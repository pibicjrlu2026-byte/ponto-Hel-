import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashResearcherCode } from "../../../src/modules/fieldwork/researcherCode.js";
import { parseResetToken } from "../../../src/modules/passwordReset/recovery.js";
import { ADMIN_RESET_TTL_MS, ManageUsers, UserAdminRejectedError, type AuditEntry, type PointFields, type PointStatus, type Role, type UserAdminStore } from "../../../src/modules/userAdmin/userAdmin.js";
import type { StoredResearcherCode } from "../../../src/modules/fieldwork/researcherCode.js";

function setup() {
  const profiles = new Map<string, { name: string; role: Role }>([
    ["adm", { name: "Coordenação", role: "user" }],
    ["ana", { name: "Ana", role: "user" }],
    ["loja", { name: "Dona Maria", role: "company" }],
  ]);
  const points = new Map<string, PointFields & { status: PointStatus }>([["loja", { name: "Mercadinho", activity: "", address: "Rua A", phone: "", hours: "", status: "liberado" }]]);
  const admins = new Set(["adm"]);
  const researchers = new Set<string>();
  const emails = new Map<string, string>();
  const disabled = new Set<string>();
  const revoked: string[] = [];
  const tokens = new Map<string, { secretHash: string; expiresAtMs: number }>();
  const audit: AuditEntry[] = [];
  let code: StoredResearcherCode | null = null;
  const store: UserAdminStore = {
    profiles: async () => [...profiles].map(([uid, p]) => ({ uid, ...p })),
    profile: async (uid) => profiles.get(uid) ?? null,
    updateProfile: async (uid, patch) => void profiles.set(uid, { ...profiles.get(uid)!, ...patch }),
    points: async () => new Map(points),
    updatePoint: async (uid, f) => void points.set(uid, { ...points.get(uid)!, ...f }),
    admins: async () => new Set(admins),
    researchers: async () => new Set(researchers),
    setAdmin: async (uid, on) => void (on ? admins.add(uid) : admins.delete(uid)),
    setResearcher: async (uid, on) => void (on ? researchers.add(uid) : researchers.delete(uid)),
    recoveryEmails: async () => new Set(emails.keys()),
    saveResearcherCode: async (c) => void (code = c),
    audit: async (e) => void audit.push(e),
  };
  const logins = {
    lookupMany: async (uids: string[]) => uids.map((uid) => ({ uid, disabled: disabled.has(uid), createdAtMs: 1, lastLoginMs: null })),
    setDisabled: async (uid: string, d: boolean) => void (d ? disabled.add(uid) : disabled.delete(uid)),
    revokeRefreshTokens: async (uid: string) => void revoked.push(uid),
  };
  const recovery = {
    setRecoveryEmail: async (uid: string, e: string) => void emails.set(uid, e),
    removeRecoveryEmail: async (uid: string) => void emails.delete(uid),
    saveResetToken: async (uid: string, t: { secretHash: string; expiresAtMs: number }) => void tokens.set(uid, t),
  };
  const users = new ManageUsers({ isAdmin: async (u) => admins.has(u) }, store, logins, recovery, { now: () => 10_000 }, "https://x.test/redefinir.html");
  return { users, profiles, points, admins, researchers, emails, disabled, revoked, tokens, audit, code: () => code };
}

const rejects = (p: Promise<unknown>, reason: string) => assert.rejects(p, (e) => e instanceof UserAdminRejectedError && e.reason === reason);

describe("administração de contas", () => {
  it("só admin lista e altera; pesquisadora não", async () => {
    const t = setup();
    t.researchers.add("ana");
    await rejects(t.users.list("ana"), "not_admin");
    await rejects(t.users.update("ana", "loja", { name: "X" }), "not_admin");
    const list = await t.users.list("adm");
    assert.deepEqual(list.map((u) => u.name), ["Ana", "Coordenação", "Dona Maria"]);
    assert.equal(list.find((u) => u.uid === "loja")!.point!.name, "Mercadinho");
    assert.equal(list.find((u) => u.uid === "ana")!.researcher, true);
  });

  it("corrige nome, tipo, ponto, níveis e e-mail, e registra tudo", async () => {
    const t = setup();
    const changed = await t.users.update("adm", "loja", { name: "Maria S.", point: { address: "Rua B, 10" }, researcher: true, recoveryEmail: "Maria@Ex.com" });
    assert.deepEqual(changed.sort(), ["name", "point.address", "recoveryEmail", "researcher"]);
    assert.equal(t.profiles.get("loja")!.name, "Maria S.");
    assert.equal(t.points.get("loja")!.address, "Rua B, 10");
    assert.equal(t.emails.get("loja"), "maria@ex.com");
    assert.ok(t.researchers.has("loja"));
    assert.equal(t.audit.at(-1)!.targetUid, "loja");
    await t.users.update("adm", "ana", { role: "company", admin: true });
    assert.equal(t.profiles.get("ana")!.role, "company");
    assert.ok(t.admins.has("ana"));
  });

  it("desativar a conta derruba as sessões abertas", async () => {
    const t = setup();
    await t.users.update("adm", "ana", { disabled: true });
    assert.ok(t.disabled.has("ana"));
    assert.deepEqual(t.revoked, ["ana"]);
    await t.users.update("adm", "ana", { disabled: false });
    assert.ok(!t.disabled.has("ana"));
  });

  it("recusa dados inválidos e não deixa a administração se trancar fora", async () => {
    const t = setup();
    await rejects(t.users.update("adm", "ana", { name: "  " }), "invalid");
    await rejects(t.users.update("adm", "ana", { role: "admin" }), "invalid");
    await rejects(t.users.update("adm", "ana", { recoveryEmail: "sem-arroba" }), "invalid");
    await rejects(t.users.update("adm", "ana", { point: { name: "X" } }), "not_found");
    await rejects(t.users.update("adm", "adm", { admin: false }), "self_lockout");
    await rejects(t.users.update("adm", "adm", { disabled: true }), "self_lockout");
    await rejects(t.users.update("adm", "ninguem", { name: "X" }), "not_found");
  });

  it("link de senha: uso único, 1 hora, a administração não escolhe a senha", async () => {
    const t = setup();
    const link = await t.users.resetLink("adm", "ana");
    assert.equal(link.expiresAtMs, 10_000 + ADMIN_RESET_TTL_MS);
    const token = link.url.split("#")[1]!;
    assert.ok(link.url.startsWith("https://x.test/redefinir.html#"));
    assert.equal(parseResetToken(token)!.uid, "ana");
    assert.equal(t.tokens.get("ana")!.expiresAtMs, link.expiresAtMs);
    assert.equal(t.audit.at(-1)!.action, "reset-link");
    await rejects(t.users.resetLink("ana", "adm"), "not_admin");
  });

  it("troca o código da equipe e recusa código fraco", async () => {
    const t = setup();
    await rejects(t.users.changeTeamCode("adm", "abc"), "weak_code");
    await rejects(t.users.changeTeamCode("adm", "SOMENTELETRAS"), "weak_code");
    await rejects(t.users.changeTeamCode("ana", "PH-NOVO-2027"), "not_admin");
    await t.users.changeTeamCode("adm", "ph-novo-2027");
    const c = t.code()!;
    assert.equal(c.hash, hashResearcherCode(c.salt, "PHNOVO2027"));
    assert.equal(t.audit.at(-1)!.action, "team-code");
  });
});

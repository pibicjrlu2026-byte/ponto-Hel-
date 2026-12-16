import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { researcherCodeMatches } from "../../../src/modules/fieldwork/researcherCode.js";
import { adminInviteMatches, ADMIN_INVITE_TTL_MS, type StoredAdminInvite } from "../../../src/modules/userAdmin/adminInvite.js";
import { ManageUsers, UserAdminRejectedError, type AccessCodeType, type AuditEntry, type ManagedAccessCode, type PointFields, type PointStatus, type Role, type UserAdminStore } from "../../../src/modules/userAdmin/userAdmin.js";
import type { StoredResearcherCode } from "../../../src/modules/fieldwork/researcherCode.js";
import { HmacIdentityFingerprint } from "../../../src/modules/authentication/identityFingerprint.js";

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
  const audit: AuditEntry[] = [];
  const accessCodes: ManagedAccessCode[] = [];
  const issueKeys = new Map<string, { requestFingerprint: string; id: string; code: string; expiresAt: number; type: "researcher" | "admin" }>();
  let code: StoredResearcherCode | null = null;
  let adminInvite: StoredAdminInvite | null = null;
  const store: UserAdminStore = {
    profiles: async () => [...profiles].map(([uid, p]) => ({ uid, ...p })),
    profile: async (uid) => profiles.get(uid) ?? null,
    updateAccess: async (uid, patch) => {
      const current = profiles.get(uid);
      if (!current) return "not_found";
      const nextRole = patch.role ?? current.role;
      const nextAdmin = patch.admin ?? admins.has(uid);
      const nextResearcher = patch.researcher ?? researchers.has(uid);
      if (nextRole === "company" && (nextAdmin || nextResearcher)) return "invalid";
      profiles.set(uid, { ...current, ...(patch.name ? { name: patch.name } : {}), ...(patch.role ? { role: patch.role } : {}) });
      if (patch.admin === true) admins.add(uid);
      else if (patch.admin === false) admins.delete(uid);
      if (patch.researcher === true) researchers.add(uid);
      else if (patch.researcher === false) researchers.delete(uid);
      return "updated";
    },
    points: async () => new Map(points),
    updatePoint: async (uid, f) => void points.set(uid, { ...points.get(uid)!, ...f }),
    admins: async () => new Set(admins),
    researchers: async () => new Set(researchers),
    recoveryEmails: async () => new Set(emails.keys()),
    createResearcherCode: async (c, _by, at) => {
      code = c;
    accessCodes.push({ id: c.id, type: "researcher", state: c.state, createdAt: at, expiresAt: c.expiresAt, redeemedAt: null, redeemedBy: null, redeemedByName: null });
    },
    createAdminInvite: async (invite, _by, at) => {
      adminInvite = invite;
    accessCodes.push({ id: invite.id, type: "admin", state: invite.state, createdAt: at, expiresAt: invite.expiresAt, redeemedAt: null, redeemedBy: null, redeemedByName: null });
    },
    issueResearcherCodeIdempotently: async (c, _by, at, shareCode, request) => {
      const prior = issueKeys.get(request.keyId);
      if (prior) return prior.type === "researcher" && prior.requestFingerprint === request.requestFingerprint ? { status: "replayed", ...prior } : { status: "conflict" };
      await store.createResearcherCode(c, _by, at, shareCode);
      const value = { type: "researcher" as const, requestFingerprint: request.requestFingerprint, id: c.id, code: shareCode, expiresAt: c.expiresAt };
      issueKeys.set(request.keyId, value);
      return { status: "created" as const, ...value };
    },
    issueAdminInviteIdempotently: async (invite, _by, at, shareCode, request) => {
      const prior = issueKeys.get(request.keyId);
      if (prior) return prior.type === "admin" && prior.requestFingerprint === request.requestFingerprint ? { status: "replayed", ...prior } : { status: "conflict" };
      await store.createAdminInvite(invite, _by, at, shareCode);
      const value = { type: "admin" as const, requestFingerprint: request.requestFingerprint, id: invite.id, code: shareCode, expiresAt: invite.expiresAt };
      issueKeys.set(request.keyId, value);
      return { status: "created" as const, ...value };
    },
    accessCodes: async () => accessCodes.map((item) => ({ ...item })),
    revokeAccessCode: async (type: AccessCodeType, id: string, _by, at) => {
      const found = accessCodes.find((item) => item.type === type && item.id === id);
      if (!found) return "not_found";
      if (found.state !== "issued" || found.expiresAt <= at) return "inactive";
      found.state = "revoked";
      return "revoked";
    },
    resolveResearcherRequest: async (_uid, decision) => decision === "grant" ? "granted" : "denied",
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
  };
  const users = new ManageUsers({ isAdmin: async (u) => admins.has(u) }, store, logins, recovery, { now: () => 10_000 }, new HmacIdentityFingerprint("test-key"));
  return { users, profiles, points, admins, researchers, emails, disabled, revoked, audit, code: () => code, adminInvite: () => adminInvite };
}

const rejects = (p: Promise<unknown>, reason: string) => assert.rejects(p, (e) => e instanceof UserAdminRejectedError && e.reason === reason);

describe("administração de contas", () => {
  it("só admin lista e altera; pesquisadora não", async () => {
    const t = setup();
    t.researchers.add("ana");
    await rejects(t.users.list("ana"), "not_admin");
    await rejects(t.users.update("ana", "loja", { name: "X" }), "not_admin");
    const list = await t.users.list("adm");
    assert.deepEqual(list.map((u) => u.name), ["Ana", "Coordenação", "Mercadinho"]);
    assert.equal(list.find((u) => u.uid === "loja")!.point!.name, "Mercadinho");
    assert.equal(list.find((u) => u.uid === "ana")!.researcher, true);
  });

  it("pagina a lista de contas com limite determinístico", async () => {
    const t = setup();
    const page = await t.users.listPage("adm", 2, 2);
    assert.equal(page.page, 2);
    assert.equal(page.limit, 2);
    assert.equal(page.total, 3);
    assert.equal(page.pages, 2);
    assert.deepEqual(page.items.map((u) => u.name), ["Mercadinho"]);
  });

  it("corrige nome, tipo, ponto, níveis pessoais e e-mail, e registra tudo", async () => {
    const t = setup();
    const changed = await t.users.update("adm", "loja", { name: "Maria S.", point: { address: "Rua B, 10" }, recoveryEmail: "Maria@Ex.com" });
    assert.deepEqual(changed.sort(), ["name", "point.address", "point.name", "recoveryEmail"]);
    assert.equal(t.profiles.get("loja")!.name, "Maria S.");
    assert.equal(t.points.get("loja")!.address, "Rua B, 10");
    assert.equal(t.emails.get("loja"), "maria@ex.com");
    assert.equal(t.audit.at(-1)!.targetUid, "loja");
    await t.users.update("adm", "ana", { role: "company" });
    assert.equal(t.profiles.get("ana")!.role, "company");
    assert.ok(!t.admins.has("ana"));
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

  it("emite código de uso único válido por sete dias apenas para admins", async () => {
    const t = setup();
    await rejects(t.users.issueResearcherCode("ana"), "not_admin");
    const issued = await t.users.issueResearcherCode("adm");
    const c = t.code()!;
    assert.match(issued.code, /^PH[A-HJ-NP-Z2-9]{6}$/);
    assert.equal(issued.expiresAt, 10_000 + 7 * 24 * 60 * 60 * 1000);
    assert.equal(researcherCodeMatches(c, issued.code, 10_000), true);
    assert.equal(c.state, "issued");
    assert.equal(t.audit.at(-1)!.action, "researcher-code-issued");
  });

  it("emite convite admin individual ligado a CPF válido, só para admins e por 24 horas", async () => {
    const t = setup();
    await rejects(t.users.issueAdminInvite("ana", "52998224725"), "not_admin");
    await rejects(t.users.issueAdminInvite("adm", "11111111111"), "invalid");
    await rejects(t.users.issueAdminInvite("adm", "11.222.333/0001-81"), "invalid");
    await rejects(t.users.issueAdminInvite("adm", "529abc98224725"), "invalid");
    const issued = await t.users.issueAdminInvite("adm", "529.982.247-25");
    const invite = t.adminInvite()!;
    assert.match(issued.code, /^AD[A-HJ-NP-Z2-9]{6}$/);
    assert.equal(issued.code.length, 8);
    assert.equal(issued.expiresAt, 10_000 + ADMIN_INVITE_TTL_MS);
    assert.equal(adminInviteMatches(invite, issued.code, "52998224725", 10_000), true);
    assert.equal(adminInviteMatches(invite, issued.code, "11144477735", 10_000), false);
    assert.equal(adminInviteMatches(invite, issued.code, "52998224725", issued.expiresAt), false);
    assert.equal(t.audit.at(-1)!.action, "admin-invite-issued");
    assert.equal(JSON.stringify(t.audit).includes("52998224725"), false);
  });

  it("admin lista metadados e cancela somente códigos ainda ativos", async () => {
    const t = setup();
    await rejects(t.users.listAccessCodes("ana"), "not_admin");
    const issued = await t.users.issueResearcherCode("adm");
    const invite = await t.users.issueAdminInvite("adm", "52998224725");
    const codes = await t.users.listAccessCodes("adm");
    assert.deepEqual(codes.map(({ type }) => type).sort(), ["admin", "researcher"]);
    assert.equal(JSON.stringify(codes).includes(issued.code), false);
    await t.users.revokeAccessCode("adm", "researcher", issued.id);
    assert.equal((await t.users.listAccessCodes("adm")).find((code) => code.type === "researcher")!.state, "revoked");
    await rejects(t.users.revokeAccessCode("adm", "researcher", issued.id), "inactive_code");
    await rejects(t.users.revokeAccessCode("ana", "admin", invite.id), "not_admin");
    assert.equal(t.audit.at(-1)!.action, "access-code-revoked");
  });

  it("recusa tipo e identificador de código inválidos", async () => {
    const t = setup();
    await rejects(t.users.revokeAccessCode("adm", "admin", "abc"), "invalid");
    await rejects(t.users.revokeAccessCode("adm", "other", "a".repeat(64)), "invalid");
  });

  it("não concede pesquisadora a contas de empresa", async () => {
    const t = setup();
    await rejects(t.users.update("adm", "loja", { researcher: true }), "invalid");
    await rejects(t.users.update("adm", "ana", { role: "company", researcher: true }), "invalid");
    await rejects(t.users.update("adm", "ana", { role: "company", admin: true }), "invalid");
  });

  it("admin processa pedidos de pesquisadora com autorização e registra decisão", async () => {
    const t = setup();
    await rejects(t.users.resolveResearcherRequest("ana", "bia", "grant"), "not_admin");
    await rejects(t.users.resolveResearcherRequest("adm", "bia", "other"), "invalid");
    await t.users.resolveResearcherRequest("adm", "bia", "grant");
    assert.equal(t.audit.at(-1)!.action, "researcher-request-granted");
    assert.equal(t.audit.at(-1)!.targetUid, "bia");
  });

  it("conta e ponto têm um nome só; horário por dias é aceito junto com o texto", async () => {
    const t = setup();
    assert.equal((await t.users.list("adm")).find((u) => u.uid === "loja")!.name, "Mercadinho");
    await t.users.update("adm", "loja", { point: { name: "Padaria Nova" } });
    const named = async () => { const u = (await t.users.list("adm")).find((x) => x.uid === "loja")!; return [u.name, u.point!.name]; };
    assert.deepEqual(await named(), ["Padaria Nova", "Padaria Nova"]);
    await t.users.update("adm", "loja", { name: "Padaria da Praça" });
    assert.deepEqual(await named(), ["Padaria da Praça", "Padaria da Praça"]);
    const schedule = [{ days: [1, 2], open: "08:00", close: "18:00" }];
    assert.deepEqual(await t.users.update("adm", "loja", { point: { hours: "Seg e Ter, 8h às 18h", schedule } }), ["point.hours", "point.schedule"]);
    await rejects(t.users.update("adm", "loja", { point: { schedule } }), "invalid");
    assert.deepEqual(await t.users.update("adm", "loja", { point: { lat: -9.65, lng: -35.7 } }), ["point.lat", "point.lng"]);
    await rejects(t.users.update("adm", "loja", { point: { lat: -9.65 } }), "invalid");
    await rejects(t.users.update("adm", "loja", { point: { lat: 95, lng: 0 } }), "invalid");
    await rejects(t.users.update("adm", "loja", { point: { hours: "x", schedule: [{ days: [], open: "08:00", close: "18:00" }] } }), "invalid");
  });
});

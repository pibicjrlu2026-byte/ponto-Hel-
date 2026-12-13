import type { Clock } from "../../shared/clock.js";
import type { LoginInfo } from "../../shared/firebase/restAdminAuth.js";
import type { AdminDirectory } from "../account/ports.js";
import { newResearcherCode, type StoredResearcherCode } from "../fieldwork/researcherCode.js";
import type { RecoveryStore } from "../passwordReset/ports.js";
import { isValidCpf, normalizedDocument } from "../authentication/documentId.js";
import { newAdminInvite, type StoredAdminInvite } from "./adminInvite.js";

/**
 * Administração de contas (só admins, coleção admins/): ver e corrigir dados,
 * níveis de acesso e e-mail de recuperação. A administração nunca define nem
 * vê senha, nem o CPF/CNPJ (só existe o resumo). Toda ação fica no registro de auditoria.
 */
export type Role = "user" | "company";
export type AccessPatch = Partial<{ name: string; role: Role; admin: boolean; researcher: boolean }>;
export type AccessUpdateResult = "updated" | "not_found" | "invalid";
export type PointFields = { name: string; activity: string; address: string; phone: string; hours: string };
export type PointStatus = "pending" | "liberado" | "bloqueado";

export type AdminUserRow = {
  uid: string;
  name: string;
  role: Role;
  admin: boolean;
  researcher: boolean;
  disabled: boolean;
  hasRecoveryEmail: boolean;
  point: (PointFields & { status: PointStatus }) | null;
  createdAtMs: number | null;
  lastLoginMs: number | null;
};

export type AuditEntry = { actorUid: string; targetUid: string | null; action: string; fields: string[]; at: number };
export type ResearcherRequestDecision = "grant" | "deny";
export type ResearcherRequestResolution = "granted" | "denied" | "not_found" | "not_personal_account";
export type AccessCodeType = "researcher" | "admin";
export type AccessCodeState = "issued" | "redeemed" | "revoked" | "expired";
export type ManagedAccessCode = {
  id: string;
  type: AccessCodeType;
  state: AccessCodeState;
  createdAt: number;
  expiresAt: number;
  redeemedAt: number | null;
};
export type AccessCodeRevocation = "revoked" | "not_found" | "inactive";

export interface UserAdminStore {
  profiles(): Promise<{ uid: string; name: string; role: Role }[]>;
  profile(uid: string): Promise<{ name: string; role: Role } | null>;
  updateAccess(uid: string, patch: AccessPatch, by: string, at: number): Promise<AccessUpdateResult>;
  points(): Promise<Map<string, PointFields & { status: PointStatus }>>;
  updatePoint(uid: string, fields: Partial<PointFields>): Promise<void>;
  admins(): Promise<Set<string>>;
  researchers(): Promise<Set<string>>;
  resolveResearcherRequest(uid: string, decision: ResearcherRequestDecision, by: string, at: number): Promise<ResearcherRequestResolution>;
  recoveryEmails(): Promise<Set<string>>;
  createResearcherCode(code: StoredResearcherCode, by: string, at: number): Promise<void>;
  createAdminInvite(invite: StoredAdminInvite, by: string, at: number): Promise<void>;
  accessCodes(): Promise<ManagedAccessCode[]>;
  revokeAccessCode(type: AccessCodeType, id: string, by: string, at: number): Promise<AccessCodeRevocation>;
  audit(entry: AuditEntry): Promise<void>;
}

export interface LoginAdmin {
  lookupMany(uids: string[]): Promise<LoginInfo[]>;
  setDisabled(uid: string, disabled: boolean): Promise<void>;
  revokeRefreshTokens(uid: string): Promise<void>;
}

export type UserAdminRejection = "not_admin" | "not_found" | "invalid" | "self_lockout" | "inactive_code";
export class UserAdminRejectedError extends Error {
  constructor(readonly reason: UserAdminRejection) {
    super(reason);
  }
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const LIMITS: Record<keyof PointFields, number> = { name: 80, activity: 80, address: 160, phone: 20, hours: 80 };

const cleanText = (v: unknown, max: number, required = false): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (t.length > max || (required && !t)) return null;
  return t;
};

export type UserPatch = {
  name?: unknown;
  role?: unknown;
  point?: unknown;
  admin?: unknown;
  researcher?: unknown;
  disabled?: unknown;
  recoveryEmail?: unknown;
};

export class ManageUsers {
  constructor(
    private readonly admins: AdminDirectory,
    private readonly store: UserAdminStore,
    private readonly logins: LoginAdmin,
    private readonly recovery: Pick<RecoveryStore, "setRecoveryEmail" | "removeRecoveryEmail">,
    private readonly clock: Clock,
  ) {}

  private async requireAdmin(uid: string) {
    if (!(await this.admins.isAdmin(uid))) throw new UserAdminRejectedError("not_admin");
  }

  async list(actor: string): Promise<AdminUserRow[]> {
    await this.requireAdmin(actor);
    const [profiles, points, admins, researchers, emails] = await Promise.all([this.store.profiles(), this.store.points(), this.store.admins(), this.store.researchers(), this.store.recoveryEmails()]);
    const logins = new Map((await this.logins.lookupMany(profiles.map((p) => p.uid))).map((l) => [l.uid, l]));
    return profiles
      .map((p) => {
        const l = logins.get(p.uid);
        return {
          ...p,
          admin: admins.has(p.uid),
          researcher: researchers.has(p.uid),
          disabled: l?.disabled ?? false,
          hasRecoveryEmail: emails.has(p.uid),
          point: points.get(p.uid) ?? null,
          createdAtMs: l?.createdAtMs ?? null,
          lastLoginMs: l?.lastLoginMs ?? null,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }

  /** Corrige dados e níveis de acesso. A administração não tira o próprio admin nem desativa a si mesma. */
  async update(actor: string, uid: string, patch: UserPatch): Promise<string[]> {
    await this.requireAdmin(actor);
    if (!patch || typeof patch !== "object" || Array.isArray(patch) || Object.keys(patch).some((key) => !["name", "role", "point", "admin", "researcher", "disabled", "recoveryEmail"].includes(key))) {
      throw new UserAdminRejectedError("invalid");
    }
    const profile = await this.store.profile(uid);
    if (!profile) throw new UserAdminRejectedError("not_found");
    const now = this.clock.now();
    const changed: string[] = [];

    const accessPatch: AccessPatch = {};
    if (patch.name !== undefined) {
      const name = cleanText(patch.name, 80, true);
      if (!name) throw new UserAdminRejectedError("invalid");
      accessPatch.name = name;
    }
    if (patch.role !== undefined) {
      if (patch.role !== "user" && patch.role !== "company") throw new UserAdminRejectedError("invalid");
      accessPatch.role = patch.role;
    }
    for (const key of ["admin", "researcher", "disabled"] as const) {
      if (patch[key] !== undefined && typeof patch[key] !== "boolean") throw new UserAdminRejectedError("invalid");
    }
    if (typeof patch.admin === "boolean") accessPatch.admin = patch.admin;
    if (typeof patch.researcher === "boolean") accessPatch.researcher = patch.researcher;
    if (uid === actor && (patch.admin === false || patch.disabled === true)) throw new UserAdminRejectedError("self_lockout");

    let pointPatch: Partial<PointFields> = {};
    if (patch.point !== undefined) {
      if (patch.point !== null && (typeof patch.point !== "object" || Array.isArray(patch.point))) throw new UserAdminRejectedError("invalid");
      const raw = (patch.point ?? {}) as Record<string, unknown>;
      for (const key of Object.keys(LIMITS) as (keyof PointFields)[]) {
        if (raw[key] === undefined) continue;
        const v = cleanText(raw[key], LIMITS[key], key === "name");
        if (v === null) throw new UserAdminRejectedError("invalid");
        pointPatch[key] = v;
      }
      if (Object.keys(raw).some((key) => !(key in LIMITS))) throw new UserAdminRejectedError("invalid");
      if (Object.keys(pointPatch).length && !(await this.store.points()).has(uid)) throw new UserAdminRejectedError("not_found");
    }
    let recoveryEmail: string | null | undefined;
    if (patch.recoveryEmail !== undefined) {
      if (patch.recoveryEmail === null || patch.recoveryEmail === "") recoveryEmail = null;
      else {
        const email = typeof patch.recoveryEmail === "string" ? patch.recoveryEmail.trim().toLowerCase() : "";
        if (!EMAIL.test(email)) throw new UserAdminRejectedError("invalid");
        recoveryEmail = email;
      }
    }

    if (Object.keys(accessPatch).length) {
      const result = await this.store.updateAccess(uid, accessPatch, actor, now);
      if (result === "not_found") throw new UserAdminRejectedError("not_found");
      if (result === "invalid") throw new UserAdminRejectedError("invalid");
      changed.push(...Object.keys(accessPatch));
    }
    if (Object.keys(pointPatch).length) {
      await this.store.updatePoint(uid, pointPatch);
      changed.push(...Object.keys(pointPatch).map((k) => `point.${k}`));
    }
    if (recoveryEmail !== undefined) {
      if (recoveryEmail === null) await this.recovery.removeRecoveryEmail(uid);
      else await this.recovery.setRecoveryEmail(uid, recoveryEmail);
      changed.push("recoveryEmail");
    }
    if (typeof patch.disabled === "boolean") {
      await this.logins.setDisabled(uid, patch.disabled);
      if (patch.disabled) await this.logins.revokeRefreshTokens(uid);
      changed.push("disabled");
    }
    if (changed.length) await this.store.audit({ actorUid: actor, targetUid: uid, action: "update", fields: changed, at: now });
    return changed;
  }

  /** Emite um código individual, de uso único e com validade de sete dias. */
  async issueResearcherCode(actor: string): Promise<{ id: string; code: string; expiresAt: number }> {
    await this.requireAdmin(actor);
    const now = this.clock.now();
    const issued = newResearcherCode(now);
    await this.store.createResearcherCode(issued.stored, actor, now);
    await this.store.audit({ actorUid: actor, targetUid: null, action: "researcher-code-issued", fields: [], at: now });
    return { id: issued.stored.id, code: issued.code, expiresAt: issued.stored.expiresAt };
  }

  async issueAdminInvite(actor: string, rawCpf: unknown): Promise<{ id: string; code: string; expiresAt: number }> {
    await this.requireAdmin(actor);
    if (typeof rawCpf !== "string" || rawCpf.length > 32 || !/^[\d\s()./-]+$/.test(rawCpf) || !isValidCpf(rawCpf)) {
      throw new UserAdminRejectedError("invalid");
    }
    const now = this.clock.now();
    const issued = newAdminInvite(normalizedDocument(rawCpf), now);
    await this.store.createAdminInvite(issued.stored, actor, now);
    await this.store.audit({ actorUid: actor, targetUid: null, action: "admin-invite-issued", fields: [], at: now });
    return { id: issued.stored.id, code: issued.code, expiresAt: issued.stored.expiresAt };
  }

  async listAccessCodes(actor: string): Promise<ManagedAccessCode[]> {
    await this.requireAdmin(actor);
    const now = this.clock.now();
    return (await this.store.accessCodes())
      .map((code) => ({
        ...code,
        state: code.state === "issued" && code.expiresAt <= now ? "expired" : code.state,
      }))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  async revokeAccessCode(actor: string, rawType: unknown, rawId: unknown): Promise<void> {
    await this.requireAdmin(actor);
    if ((rawType !== "researcher" && rawType !== "admin") || typeof rawId !== "string" || !/^[a-f0-9]{64}$/.test(rawId)) {
      throw new UserAdminRejectedError("invalid");
    }
    const now = this.clock.now();
    const result = await this.store.revokeAccessCode(rawType, rawId, actor, now);
    if (result === "not_found") throw new UserAdminRejectedError("not_found");
    if (result === "inactive") throw new UserAdminRejectedError("inactive_code");
    await this.store.audit({
      actorUid: actor,
      targetUid: null,
      action: "access-code-revoked",
      fields: [rawType === "researcher" ? "researcherCode" : "adminInvite"],
      at: now,
    });
  }

  async resolveResearcherRequest(actor: string, uid: unknown, decision: unknown): Promise<void> {
    await this.requireAdmin(actor);
    if (typeof uid !== "string" || !/^[A-Za-z0-9]{1,128}$/.test(uid) || (decision !== "grant" && decision !== "deny")) {
      throw new UserAdminRejectedError("invalid");
    }
    const at = this.clock.now();
    const result = await this.store.resolveResearcherRequest(uid, decision, actor, at);
    if (result === "not_found") throw new UserAdminRejectedError("not_found");
    if (result === "not_personal_account") throw new UserAdminRejectedError("invalid");
    await this.store.audit({
      actorUid: actor,
      targetUid: uid,
      action: decision === "grant" ? "researcher-request-granted" : "researcher-request-denied",
      fields: decision === "grant" ? ["researcher"] : ["researcherRequest"],
      at,
    });
  }
}

import { randomBytes } from "node:crypto";
import type { Clock } from "../../shared/clock.js";
import type { LoginInfo } from "../../shared/firebase/restAdminAuth.js";
import type { AdminDirectory } from "../account/ports.js";
import { hashResearcherCode, normalizeResearcherCode, type StoredResearcherCode } from "../fieldwork/researcherCode.js";
import type { RecoveryStore } from "../passwordReset/ports.js";
import { newResetToken } from "../passwordReset/recovery.js";

/**
 * Administração de contas (só admins, coleção admins/): ver e corrigir dados,
 * níveis de acesso, e-mail de recuperação e gerar link de uso único para a
 * pessoa criar uma senha nova. A administração nunca define nem vê senha, nem
 * o CPF/CNPJ (só existe o resumo). Toda ação fica no registro de auditoria.
 */
export type Role = "user" | "company";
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

export interface UserAdminStore {
  profiles(): Promise<{ uid: string; name: string; role: Role }[]>;
  profile(uid: string): Promise<{ name: string; role: Role } | null>;
  updateProfile(uid: string, patch: Partial<{ name: string; role: Role }>): Promise<void>;
  points(): Promise<Map<string, PointFields & { status: PointStatus }>>;
  updatePoint(uid: string, fields: Partial<PointFields>): Promise<void>;
  admins(): Promise<Set<string>>;
  researchers(): Promise<Set<string>>;
  setAdmin(uid: string, on: boolean, by: string, at: number): Promise<void>;
  setResearcher(uid: string, on: boolean, name: string, by: string, at: number): Promise<void>;
  recoveryEmails(): Promise<Set<string>>;
  saveResearcherCode(code: StoredResearcherCode, by: string, at: number): Promise<void>;
  audit(entry: AuditEntry): Promise<void>;
}

export interface LoginAdmin {
  lookupMany(uids: string[]): Promise<LoginInfo[]>;
  setDisabled(uid: string, disabled: boolean): Promise<void>;
  revokeRefreshTokens(uid: string): Promise<void>;
}

export type UserAdminRejection = "not_admin" | "not_found" | "invalid" | "self_lockout" | "weak_code" | "not_configured";
export class UserAdminRejectedError extends Error {
  constructor(readonly reason: UserAdminRejection) {
    super(reason);
  }
}

/** Link de redefinição gerado pela administração: vale 1 hora e uma vez só. */
export const ADMIN_RESET_TTL_MS = 60 * 60_000;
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
    private readonly recovery: Pick<RecoveryStore, "setRecoveryEmail" | "removeRecoveryEmail" | "saveResetToken">,
    private readonly clock: Clock,
    private readonly resetPageUrl: string | null,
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
    const profile = await this.store.profile(uid);
    if (!profile) throw new UserAdminRejectedError("not_found");
    const now = this.clock.now();
    const changed: string[] = [];

    const profilePatch: Partial<{ name: string; role: Role }> = {};
    if (patch.name !== undefined) {
      const name = cleanText(patch.name, 80, true);
      if (!name) throw new UserAdminRejectedError("invalid");
      profilePatch.name = name;
    }
    if (patch.role !== undefined) {
      if (patch.role !== "user" && patch.role !== "company") throw new UserAdminRejectedError("invalid");
      profilePatch.role = patch.role;
    }
    if (patch.point !== undefined) {
      const raw = (patch.point ?? {}) as Record<string, unknown>;
      const fields: Partial<PointFields> = {};
      for (const key of Object.keys(LIMITS) as (keyof PointFields)[]) {
        if (raw[key] === undefined) continue;
        const v = cleanText(raw[key], LIMITS[key], key === "name");
        if (v === null) throw new UserAdminRejectedError("invalid");
        fields[key] = v;
      }
      if (Object.keys(fields).length) {
        if (!(await this.store.points()).has(uid)) throw new UserAdminRejectedError("not_found");
        await this.store.updatePoint(uid, fields);
        changed.push(...Object.keys(fields).map((k) => `point.${k}`));
      }
    }
    if (patch.recoveryEmail !== undefined) {
      if (patch.recoveryEmail === null || patch.recoveryEmail === "") await this.recovery.removeRecoveryEmail(uid);
      else {
        const email = typeof patch.recoveryEmail === "string" ? patch.recoveryEmail.trim().toLowerCase() : "";
        if (!EMAIL.test(email)) throw new UserAdminRejectedError("invalid");
        await this.recovery.setRecoveryEmail(uid, email);
      }
      changed.push("recoveryEmail");
    }
    for (const key of ["admin", "researcher", "disabled"] as const) {
      if (patch[key] !== undefined && typeof patch[key] !== "boolean") throw new UserAdminRejectedError("invalid");
    }
    if (uid === actor && (patch.admin === false || patch.disabled === true)) throw new UserAdminRejectedError("self_lockout");

    if (Object.keys(profilePatch).length) {
      await this.store.updateProfile(uid, profilePatch);
      changed.push(...Object.keys(profilePatch));
    }
    if (typeof patch.admin === "boolean") {
      await this.store.setAdmin(uid, patch.admin, actor, now);
      changed.push("admin");
    }
    if (typeof patch.researcher === "boolean") {
      await this.store.setResearcher(uid, patch.researcher, profilePatch.name ?? profile.name, actor, now);
      changed.push("researcher");
    }
    if (typeof patch.disabled === "boolean") {
      await this.logins.setDisabled(uid, patch.disabled);
      if (patch.disabled) await this.logins.revokeRefreshTokens(uid);
      changed.push("disabled");
    }
    if (changed.length) await this.store.audit({ actorUid: actor, targetUid: uid, action: "update", fields: changed, at: now });
    return changed;
  }

  /**
   * Link de uso único (1 hora) para a pessoa criar a própria senha. A
   * administração entrega o link; a senha nova só a pessoa sabe. As sessões
   * abertas caem quando ela troca.
   */
  async resetLink(actor: string, uid: string): Promise<{ url: string; expiresAtMs: number }> {
    await this.requireAdmin(actor);
    if (!this.resetPageUrl) throw new UserAdminRejectedError("not_configured");
    if (!(await this.store.profile(uid))) throw new UserAdminRejectedError("not_found");
    const now = this.clock.now();
    const { token, secretHash } = newResetToken(uid);
    const expiresAtMs = now + ADMIN_RESET_TTL_MS;
    await this.recovery.saveResetToken(uid, { secretHash, expiresAtMs });
    await this.store.audit({ actorUid: actor, targetUid: uid, action: "reset-link", fields: [], at: now });
    return { url: `${this.resetPageUrl}#${token}`, expiresAtMs };
  }

  /** Troca o código da equipe: o antigo deixa de valer na hora; quem já é pesquisadora continua. */
  async changeTeamCode(actor: string, code: unknown): Promise<void> {
    await this.requireAdmin(actor);
    const normalized = normalizeResearcherCode(code);
    if (normalized.length < 8 || normalized.length > 32 || !/[A-Z]/.test(normalized) || !/[0-9]/.test(normalized)) throw new UserAdminRejectedError("weak_code");
    const salt = randomBytes(16).toString("hex");
    const now = this.clock.now();
    await this.store.saveResearcherCode({ salt, hash: hashResearcherCode(salt, normalized), active: true }, actor, now);
    await this.store.audit({ actorUid: actor, targetUid: null, action: "team-code", fields: [], at: now });
  }
}

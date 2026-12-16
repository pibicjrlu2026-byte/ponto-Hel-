import { parseSchedule, type ScheduleGroup } from "../points/point.js";
import type { Clock } from "../../shared/clock.js";
import type { LoginInfo } from "../../shared/firebase/restAdminAuth.js";
import type { AdminDirectory } from "../account/ports.js";
import { newResearcherCode, type StoredResearcherCode } from "../fieldwork/researcherCode.js";
import type { RecoveryStore } from "../passwordReset/ports.js";
import { isValidCpf, normalizedDocument } from "../authentication/documentId.js";
import { newAdminInvite, type StoredAdminInvite } from "./adminInvite.js";
import type { IdentityFingerprint } from "../authentication/identityFingerprint.js";

/**
 * Administração de contas (só admins, coleção admins/): ver e corrigir dados,
 * níveis de acesso e e-mail de recuperação. A administração nunca define nem
 * vê senha, nem o CPF/CNPJ (só existe o resumo). Toda ação fica no registro de auditoria.
 */
export type Role = "user" | "company";
export type AccessPatch = Partial<{ name: string; role: Role; admin: boolean; researcher: boolean }>;
export type AccessUpdateResult = "updated" | "not_found" | "invalid";
/** `schedule` anda junto com o texto em `hours`: é ele que o mapa usa para dizer se está aberto. */
export type PointPatch = Partial<PointFields> & { schedule?: ScheduleGroup[]; lat?: number; lng?: number };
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
  redeemedBy: string | null;
  redeemedByName: string | null;
  shareCode?: string | null;
};
export type AccessCodeRevocation = "revoked" | "not_found" | "inactive";
export type InviteCodeSummaryDTO = ManagedAccessCode;
export type PaginatedResponse<T> = { items: T[]; page: number; limit: number; total: number; pages: number };
export type InviteIssueRequest = { keyId: string; requestFingerprint: string };
export type IdempotentInviteIssue = { status: "created" | "replayed"; id: string; code: string; expiresAt: number } | { status: "conflict" };

export interface UserAdminStore {
  profiles(): Promise<{ uid: string; name: string; role: Role }[]>;
  profile(uid: string): Promise<{ name: string; role: Role } | null>;
  updateAccess(uid: string, patch: AccessPatch, by: string, at: number): Promise<AccessUpdateResult>;
  points(): Promise<Map<string, PointFields & { status: PointStatus }>>;
  updatePoint(uid: string, fields: PointPatch): Promise<void>;
  admins(): Promise<Set<string>>;
  researchers(): Promise<Set<string>>;
  resolveResearcherRequest(uid: string, decision: ResearcherRequestDecision, by: string, at: number): Promise<ResearcherRequestResolution>;
  recoveryEmails(): Promise<Set<string>>;
  createResearcherCode(code: StoredResearcherCode, by: string, at: number, shareCode?: string): Promise<void>;
  createAdminInvite(invite: StoredAdminInvite, by: string, at: number, shareCode?: string): Promise<void>;
  issueResearcherCodeIdempotently(code: StoredResearcherCode, by: string, at: number, shareCode: string, request: InviteIssueRequest): Promise<IdempotentInviteIssue>;
  issueAdminInviteIdempotently(invite: StoredAdminInvite, by: string, at: number, shareCode: string, request: InviteIssueRequest): Promise<IdempotentInviteIssue>;
  accessCodes(page?: number, limit?: number): Promise<ManagedAccessCode[]>;
  accessCodeCount?(): Promise<number>;
  revokeAccessCode(type: AccessCodeType, id: string, by: string, at: number): Promise<AccessCodeRevocation>;
  audit(entry: AuditEntry): Promise<void>;
}

export interface LoginAdmin {
  lookupMany(uids: string[]): Promise<LoginInfo[]>;
  setDisabled(uid: string, disabled: boolean): Promise<void>;
  revokeRefreshTokens(uid: string): Promise<void>;
}

export type UserAdminRejection = "not_admin" | "not_found" | "invalid" | "self_lockout" | "inactive_code" | "idempotency_conflict";
export class UserAdminRejectedError extends Error {
  constructor(readonly reason: UserAdminRejection) {
    super(reason);
  }
}

const fold = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export type UserListFilter = "todas" | "ativas" | "desativadas" | "equipe";
const USER_LIST_FILTERS: Record<UserListFilter, (u: AdminUserRow) => boolean> = {
  todas: () => true,
  ativas: (u) => !u.disabled,
  desativadas: (u) => u.disabled,
  equipe: (u) => u.admin || u.researcher,
};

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
    private readonly identityFingerprint: IdentityFingerprint,
  ) {}

  private async requireAdmin(uid: string) {
    if (!(await this.admins.isAdmin(uid))) throw new UserAdminRejectedError("not_admin");
  }

  private async listAll(actor: string): Promise<AdminUserRow[]> {
    await this.requireAdmin(actor);
    const [profiles, points, admins, researchers, emails] = await Promise.all([this.store.profiles(), this.store.points(), this.store.admins(), this.store.researchers(), this.store.recoveryEmails()]);
    const logins = new Map((await this.logins.lookupMany(profiles.map((p) => p.uid))).map((l) => [l.uid, l]));
    return profiles
      .map((p) => {
        const l = logins.get(p.uid);
        return {
          ...p,
          name: (p.role === "company" && points.get(p.uid)?.name) || p.name,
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

  async list(actor: string): Promise<AdminUserRow[]> {
    return this.listAll(actor);
  }

  /** Busca e filtro rodam aqui, sobre todas as contas, e não só sobre a página carregada. */
  async listPage(actor: string, page = 1, limit = 5, query: { role?: string | null; filter?: string | null; search?: string | null } = {}): Promise<PaginatedResponse<AdminUserRow> & { counts: Record<UserListFilter, number> }> {
    const term = fold((query.search ?? "").trim());
    const base = (await this.listAll(actor)).filter((u) => (!query.role || u.role === query.role) && (!term || fold(`${u.name} ${u.point?.name ?? ""}`).includes(term)));
    const filter = query.filter && Object.hasOwn(USER_LIST_FILTERS, query.filter) ? (query.filter as UserListFilter) : "todas";
    const all = base.filter(USER_LIST_FILTERS[filter]);
    const counts = Object.fromEntries(Object.entries(USER_LIST_FILTERS).map(([id, match]) => [id, base.filter(match).length])) as Record<UserListFilter, number>;
    const safeLimit = Math.max(1, Math.min(100, Math.trunc(limit) || 5));
    const total = all.length;
    const pages = Math.max(1, Math.ceil(total / safeLimit));
    const safePage = Math.max(1, Math.min(pages, Math.trunc(page) || 1));
    return { items: all.slice((safePage - 1) * safeLimit, safePage * safeLimit), page: safePage, limit: safeLimit, total, pages, counts };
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

    let pointPatch: PointPatch = {};
    if (patch.point !== undefined) {
      if (patch.point !== null && (typeof patch.point !== "object" || Array.isArray(patch.point))) throw new UserAdminRejectedError("invalid");
      const raw = (patch.point ?? {}) as Record<string, unknown>;
      for (const key of Object.keys(LIMITS) as (keyof PointFields)[]) {
        if (raw[key] === undefined) continue;
        const v = cleanText(raw[key], LIMITS[key], key === "name");
        if (v === null) throw new UserAdminRejectedError("invalid");
        pointPatch[key] = v;
      }
      if (Object.keys(raw).some((key) => !(key in LIMITS) && !["schedule", "lat", "lng"].includes(key))) throw new UserAdminRejectedError("invalid");
      // A posição muda inteira: meia coordenada poria o ponto em outro lugar.
      if (raw.lat !== undefined || raw.lng !== undefined) {
        const { lat, lng } = raw;
        if (typeof lat !== "number" || typeof lng !== "number" || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) throw new UserAdminRejectedError("invalid");
        pointPatch.lat = lat;
        pointPatch.lng = lng;
      }
      if (raw.schedule !== undefined) {
        const schedule = parseSchedule(raw.schedule);
        if (!schedule || pointPatch.hours === undefined) throw new UserAdminRejectedError("invalid");
        pointPatch.schedule = schedule;
      }
      if (Object.keys(pointPatch).length && !(await this.store.points()).has(uid)) throw new UserAdminRejectedError("not_found");
    }
    // No ponto de acolhimento o nome é um só: mudar na conta ou no ponto muda nos dois.
    if ((accessPatch.role ?? profile.role) === "company") {
      if (pointPatch.name !== undefined) accessPatch.name = pointPatch.name;
      else if (accessPatch.name !== undefined && (await this.store.points()).has(uid)) pointPatch.name = accessPatch.name;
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
  async issueResearcherCode(actor: string, request?: InviteIssueRequest): Promise<{ id: string; code: string; expiresAt: number; replayed?: boolean }> {
    await this.requireAdmin(actor);
    const now = this.clock.now();
    const issued = newResearcherCode(now);
    const result = request
      ? await this.store.issueResearcherCodeIdempotently(issued.stored, actor, now, issued.code, request)
      : (await this.store.createResearcherCode(issued.stored, actor, now, issued.code), { status: "created" as const, id: issued.stored.id, code: issued.code, expiresAt: issued.stored.expiresAt });
    if (result.status === "conflict") throw new UserAdminRejectedError("idempotency_conflict");
    if (result.status === "created") await this.store.audit({ actorUid: actor, targetUid: null, action: "researcher-code-issued", fields: [], at: now });
    return { id: result.id, code: result.code, expiresAt: result.expiresAt, ...(result.status === "replayed" ? { replayed: true } : {}) };
  }

  async issueAdminInvite(actor: string, rawCpf: unknown, request?: InviteIssueRequest): Promise<{ id: string; code: string; expiresAt: number; replayed?: boolean }> {
    await this.requireAdmin(actor);
    if (typeof rawCpf !== "string" || rawCpf.length > 32 || !/^[\d\s()./-]+$/.test(rawCpf) || !isValidCpf(rawCpf)) {
      throw new UserAdminRejectedError("invalid");
    }
    const now = this.clock.now();
    const digits = normalizedDocument(rawCpf);
    const issued = newAdminInvite(digits, now, this.identityFingerprint.forDocument(digits));
    const result = request
      ? await this.store.issueAdminInviteIdempotently(issued.stored, actor, now, issued.code, request)
      : (await this.store.createAdminInvite(issued.stored, actor, now, issued.code), { status: "created" as const, id: issued.stored.id, code: issued.code, expiresAt: issued.stored.expiresAt });
    if (result.status === "conflict") throw new UserAdminRejectedError("idempotency_conflict");
    if (result.status === "created") await this.store.audit({ actorUid: actor, targetUid: null, action: "admin-invite-issued", fields: [], at: now });
    return { id: result.id, code: result.code, expiresAt: result.expiresAt, ...(result.status === "replayed" ? { replayed: true } : {}) };
  }

  async listAccessCodes(actor: string): Promise<ManagedAccessCode[]>;
  async listAccessCodes(actor: string, page: number, limit: number): Promise<PaginatedResponse<InviteCodeSummaryDTO>>;
  async listAccessCodes(actor: string, page?: number, limit?: number): Promise<ManagedAccessCode[] | PaginatedResponse<InviteCodeSummaryDTO>> {
    await this.requireAdmin(actor);
    const now = this.clock.now();
    const [items, total] = await Promise.all([this.store.accessCodes(page, limit), page === undefined ? Promise.resolve(0) : this.store.accessCodeCount?.() ?? Promise.resolve(0)]);
    const codes = items
      .map((code) => ({
        ...code,
        state: code.state === "issued" && code.expiresAt <= now ? "expired" : code.state,
      }))
      .sort((a, b) => b.createdAt - a.createdAt);
    return page === undefined ? codes : { items: codes, page, limit: limit!, total, pages: Math.ceil(total / limit!) };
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

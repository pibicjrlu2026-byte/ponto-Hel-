import type { Clock } from "../../shared/clock.js";
import { HttpError } from "../../shared/http/httpError.js";
import type { RegistryAccess } from "./registry.js";

/** Cadastro começado e não enviado. Só quem começou e a administração veem. */
export type PointDraft = { id: string; createdBy: string; createdByName: string; name: string; step: number; form: Record<string, unknown>; position: { latitude: number; longitude: number; accuracy: number | null } | null; updatedAt: number };
export type DraftView = Omit<PointDraft, "createdBy" | "updatedAt"> & { mine: boolean; updatedAt: string };

export interface DraftStore {
  list(createdBy: string | null): Promise<PointDraft[]>;
  get(id: string): Promise<PointDraft | null>;
  save(draft: PointDraft, expireAt: number): Promise<void>;
  remove(id: string): Promise<void>;
  personName(uid: string): Promise<string | null>;
}

/** Rascunho parado some sozinho. */
export const DRAFT_TTL_MS = 90 * 86_400_000;
const TEXT_FIELDS: Record<string, number> = { name: 80, shopType: 20, staff: 10, womenOnStaff: 10, postalCode: 9, street: 70, number: 10, district: 40, city: 40, state: 2, phone: 20, email: 120, cnpj: 20, notes: 500 };
const LAST_STEP = 9;
const invalid = (): never => {
  throw new HttpError(422, "Rascunho fora do formato esperado");
};

/** O rascunho pode estar incompleto, mas só guarda os campos do cadastro. */
export function parseDraft(raw: unknown): Pick<PointDraft, "id" | "name" | "step" | "form" | "position"> {
  const v = (raw && typeof raw === "object" ? raw : invalid()) as Record<string, unknown>;
  if (typeof v.id !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(v.id)) return invalid();
  const source = (v.form && typeof v.form === "object" ? v.form : invalid()) as Record<string, unknown>;
  const form: Record<string, unknown> = {};
  for (const [key, max] of Object.entries(TEXT_FIELDS)) {
    const value = source[key] ?? "";
    if (typeof value !== "string" || value.length > max) return invalid();
    form[key] = value;
  }
  form.adhesion = Number.isInteger(source.adhesion) && Number(source.adhesion) >= 1 && Number(source.adhesion) <= 5 ? source.adhesion : null;
  if (!Array.isArray(source.schedule) || source.schedule.length > 14) return invalid();
  form.schedule = source.schedule.map((g) => {
    const { days, open, close } = (g ?? {}) as Record<string, unknown>;
    if (!Array.isArray(days) || days.length > 7 || !days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) || typeof open !== "string" || typeof close !== "string" || open.length > 5 || close.length > 5) return invalid();
    return { days, open, close };
  });
  const p = v.position as Record<string, unknown> | null | undefined;
  const ok = p && typeof p.latitude === "number" && Math.abs(p.latitude) <= 90 && typeof p.longitude === "number" && Math.abs(p.longitude) <= 180;
  return {
    id: v.id,
    name: String(form.name).trim(),
    step: Number.isInteger(v.step) ? Math.max(0, Math.min(LAST_STEP, Number(v.step))) : 0,
    form,
    position: ok ? { latitude: p.latitude as number, longitude: p.longitude as number, accuracy: typeof p.accuracy === "number" ? p.accuracy : null } : null,
  };
}

export class ManageDrafts {
  constructor(private readonly access: RegistryAccess, private readonly store: DraftStore, private readonly clock: Clock) {}

  async list(uid: string): Promise<DraftView[]> {
    const admin = await this.role(uid);
    const drafts = await this.store.list(admin ? null : uid);
    return drafts.sort((a, b) => b.updatedAt - a.updatedAt).map(({ createdBy, updatedAt, ...d }) => ({ ...d, mine: createdBy === uid, updatedAt: new Date(updatedAt).toISOString() }));
  }

  async save(uid: string, raw: unknown): Promise<void> {
    const admin = await this.role(uid);
    const draft = parseDraft(raw);
    const before = await this.store.get(draft.id);
    if (before && before.createdBy !== uid && !admin) throw new HttpError(403, "Este rascunho é de outra pessoa");
    const now = this.clock.now();
    // A administração pode continuar o rascunho; a autoria continua de quem começou.
    const author = before ? { createdBy: before.createdBy, createdByName: before.createdByName } : { createdBy: uid, createdByName: (await this.store.personName(uid)) ?? "Equipe" };
    await this.store.save({ ...draft, ...author, updatedAt: now }, now + DRAFT_TTL_MS);
  }

  async remove(uid: string, id: unknown): Promise<void> {
    const admin = await this.role(uid);
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) return invalid();
    const before = await this.store.get(id);
    if (!before) return;
    if (before.createdBy !== uid && !admin) throw new HttpError(403, "Este rascunho é de outra pessoa");
    await this.store.remove(id);
  }

  private async role(uid: string): Promise<boolean> {
    const [staff, admin] = await Promise.all([this.access.isStaff(uid), this.access.isAdmin(uid)]);
    if (!staff) throw new HttpError(403, "Acesso restrito à equipe do projeto");
    return admin;
  }
}

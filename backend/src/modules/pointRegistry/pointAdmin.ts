import type { Clock } from "../../shared/clock.js";
import { HttpError } from "../../shared/http/httpError.js";
import { isValidPointId, parseSchedule, type ScheduleGroup } from "../points/point.js";
import { externalPoint, pointNotFound } from "./pointErrors.js";

/** Ponto gravado em points/{id}. O id é a chave do documento: o único aceito para editar. */
export type InternalPointDTO = { source: "database"; id: string; name: string };
/** Lugar que existe no mapa da equipe, mas não tem ponto próprio para editar. */
export type GeographicPointDTO = { source: "geographic"; id: string; name: string };

export type PointPatch = Partial<{ name: string; activity: string; address: string; phone: string; hours: string; schedule: ScheduleGroup[]; lat: number; lng: number }>;
type TextField = "name" | "activity" | "address" | "phone" | "hours";

export interface InternalPointRepository {
  find(id: string): Promise<InternalPointDTO | null>;
  /** Confere e grava na mesma transação, com o nome da conta (se houver) e a auditoria. false = o ponto não existe. */
  update(id: string, patch: PointPatch, by: { uid: string; at: number }): Promise<boolean>;
}
export interface ExternalGeoProvider {
  find(id: string): Promise<GeographicPointDTO | null>;
}

/** A mesma regra para listar e para editar: sem nome, o documento é resto de outra gravação, não um ponto. */
export const isPersistedPoint = (data: Record<string, unknown> | undefined): boolean => typeof data?.name === "string" && data.name.trim() !== "";

const LIMITS: Record<TextField, number> = { name: 80, activity: 80, address: 160, phone: 20, hours: 80 };
const KEYS: readonly string[] = [...Object.keys(LIMITS), "schedule", "lat", "lng"];
const invalid = (): never => {
  throw new HttpError(422, "Dados fora do formato esperado");
};

export function parsePointPatch(raw: unknown): PointPatch {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return invalid();
  const v = raw as Record<string, unknown>;
  if (Object.keys(v).length === 0 || Object.keys(v).some((key) => !KEYS.includes(key))) return invalid();
  const patch: PointPatch = {};
  for (const key of Object.keys(LIMITS) as TextField[]) {
    const value = v[key];
    if (value === undefined) continue;
    if (typeof value !== "string" || value.trim().length > LIMITS[key] || (key === "name" && !value.trim())) return invalid();
    patch[key] = value.trim();
  }
  // A posição muda inteira: meia coordenada poria o ponto em outro lugar.
  if (v.lat !== undefined || v.lng !== undefined) {
    const { lat, lng } = v;
    if (typeof lat !== "number" || typeof lng !== "number" || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) return invalid();
    Object.assign(patch, { lat, lng });
  }
  if (v.schedule !== undefined) {
    const schedule = parseSchedule(v.schedule);
    if (!schedule || patch.hours === undefined) return invalid();
    patch.schedule = schedule;
  }
  return patch;
}

/** Edição de ponto pela administração. Quem manda é o ponto na base, tenha ele conta de acesso ou não. */
export class PointAdminService {
  constructor(
    private readonly access: { isAdmin(uid: string): Promise<boolean> },
    private readonly points: InternalPointRepository,
    private readonly geo: ExternalGeoProvider,
    private readonly clock: Clock,
  ) {}

  async update(actor: string, id: unknown, raw: unknown): Promise<string[]> {
    if (!(await this.access.isAdmin(actor))) throw new HttpError(403, "Acesso restrito à administração");
    if (typeof id !== "string" || !isValidPointId(id)) throw pointNotFound();
    if (!(await this.points.find(id))) throw (await this.geo.find(id)) ? externalPoint() : pointNotFound();
    const patch = parsePointPatch(raw);
    // Pode ter sido removido entre a conferência e a gravação.
    if (!(await this.points.update(id, patch, { uid: actor, at: this.clock.now() }))) throw pointNotFound();
    return Object.keys(patch);
  }
}

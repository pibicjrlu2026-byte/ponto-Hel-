import { distanceMeters, type Coords } from "../../shared/geo.js";
import { parsePointTraining, trainingBadge, type PointTraining, type TrainingBadge } from "../training/status.js";

/** Status do ponto revisado e liberado pela equipe. */
export const APPROVED_STATUS = "liberado";
/** Teto de pontos lidos por consulta: bem acima do número de pontos do projeto. */
export const MAX_APPROVED_POINTS = 500;

const POINT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const METERS_PER_KM = 1000;

/** Horário estruturado do cadastro (issue #179): dias 0 = domingo … 6 = sábado, horas "HH:MM". */
export type ScheduleGroup = { days: number[]; open: string; close: string };

type PointDetails = {
  id: string;
  name: string;
  activity: string | null;
  address: string | null;
  hours: string | null;
  schedule: ScheduleGroup[] | null;
  phone: string | null;
  lat: number;
  lng: number;
};

/** Ponto liberado pela equipe, ainda sem conferir a formação. */
export type ApprovedPoint = PointDetails & { training: PointTraining | null };

/** Só campos públicos: nada de CNPJ, dono ou status interno. */
export type PublicPoint = PointDetails & { training: TrainingBadge; distanceM?: number };

export const isValidPointId = (id: string) => POINT_ID_PATTERN.test(id);

const optionalText = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);

const MAX_SCHEDULE_GROUPS = 7;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const isDay = (d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6;

/** Repassa o horário estruturado só se estiver no formato das regras; senão null (o texto em hours segue valendo). */
export function parseSchedule(value: unknown): ScheduleGroup[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_SCHEDULE_GROUPS) return null;
  const groups: ScheduleGroup[] = [];
  for (const item of value) {
    const { days, open, close } = (item ?? {}) as Record<string, unknown>;
    if (!Array.isArray(days) || !days.length || !days.every(isDay)) return null;
    if (typeof open !== "string" || !TIME.test(open) || typeof close !== "string" || !(TIME.test(close) || close === "24:00")) return null;
    groups.push({ days: days as number[], open, close });
  }
  return groups;
}

export function toApprovedPoint(id: string, fields: Record<string, unknown>): ApprovedPoint | null {
  const { status, name, lat, lng } = fields;
  if (status !== APPROVED_STATUS || typeof lat !== "number" || typeof lng !== "number" || typeof name !== "string") return null;
  return {
    id,
    name,
    activity: optionalText(fields.activity),
    address: optionalText(fields.address),
    hours: optionalText(fields.hours),
    schedule: parseSchedule(fields.schedule),
    phone: optionalText(fields.phone),
    lat,
    lng,
    training: parsePointTraining(fields.training),
  };
}

/** Só entra no mapa quem foi liberado e está com a formação em dia (ou dentro do prazo de atualização). */
export function visibleOnMap(points: ApprovedPoint[], now: number): PublicPoint[] {
  return points.flatMap(({ training, ...details }) => {
    const badge = trainingBadge(training, now);
    return badge ? [{ ...details, training: badge }] : [];
  });
}

/** Ordena pela distância e aplica raio e limite (issue #70). */
export function nearest(points: PublicPoint[], from: Coords | null, radiusKm: number | null, limit: number): PublicPoint[] {
  if (!from) return points.slice(0, limit);
  return points
    .map((p) => ({ ...p, distanceM: Math.round(distanceMeters(from, p)) }))
    .filter((p) => radiusKm === null || p.distanceM <= radiusKm * METERS_PER_KM)
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, limit);
}

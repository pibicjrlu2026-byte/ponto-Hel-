import { parseSchedule, type ScheduleGroup } from "../points/point.js";

/**
 * Dados que o próprio ponto informa. Depois de aprovado, mudar qualquer um
 * deles é um pedido: o mapa segue com os dados antigos até a equipe aprovar.
 */
export type PointData = {
  name: string;
  activity: string;
  address: string;
  phone: string;
  hours: string;
  /** null: sem dias escolhidos (vale o texto em `hours`). */
  schedule: ScheduleGroup[] | null;
  employeeCountRange: "1" | "2a5" | "6mais" | null;
  /** null: não marcada; a posição que já existe continua. */
  lat: number | null;
  lng: number | null;
};
/** Só o que muda: aprovar não desfaz o que a equipe corrigiu nesse meio-tempo. */
export type PointChanges = Partial<PointData>;
export type PointEdit = { changes: PointChanges; requestedAt: number };

const TEXT_LIMITS = { name: 80, activity: 80, address: 160, phone: 20, hours: 80 } as const;
const STAFF: readonly unknown[] = ["1", "2a5", "6mais"];
/** Um sem o outro poria o ponto em outro lugar ou com horário que não bate com o texto. */
const TOGETHER: readonly (keyof PointData)[][] = [["lat", "lng"], ["hours", "schedule"]];

/** Corpo de POST /api/me?action=company-point; null se fora do formato. */
export function parsePointData(body: unknown): PointData | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  const texts = {} as Record<keyof typeof TEXT_LIMITS, string>;
  for (const [key, max] of Object.entries(TEXT_LIMITS) as [keyof typeof TEXT_LIMITS, number][]) {
    const value = b[key] ?? "";
    if (typeof value !== "string" || value.trim().length > max) return null;
    texts[key] = value.trim();
  }
  if (!texts.name) return null;
  const lat = b.lat ?? null;
  const lng = b.lng ?? null;
  if ((lat !== null || lng !== null) && (typeof lat !== "number" || typeof lng !== "number" || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180))) return null;
  const hasSchedule = b.schedule !== undefined && b.schedule !== null;
  const schedule = parseSchedule(b.schedule);
  if (hasSchedule && !schedule) return null;
  const range = b.employeeCountRange || null;
  if (range !== null && !STAFF.includes(range)) return null;
  return { ...texts, schedule, employeeCountRange: range as PointData["employeeCountRange"], lat: lat as number | null, lng: lng as number | null };
}

const sameSchedule = (a: ScheduleGroup[] | null, b: ScheduleGroup[] | null) => JSON.stringify((a ?? []).map((g) => [g.days, g.open, g.close])) === JSON.stringify((b ?? []).map((g) => [g.days, g.open, g.close]));

function same(key: keyof PointData, current: unknown, next: unknown): boolean {
  if (key === "schedule") return sameSchedule(parseSchedule(current), next as ScheduleGroup[] | null);
  return (current ?? (key === "employeeCountRange" ? null : "")) === next;
}

/** O que muda em relação ao que está no mapa. */
export function changesFrom(current: Record<string, unknown>, next: PointData): PointChanges {
  const changed = new Set((Object.keys(next) as (keyof PointData)[]).filter((key) => !((key === "lat" || key === "lng") && next[key] === null) && !same(key, current[key], next[key])));
  for (const group of TOGETHER) if (group.some((key) => changed.has(key))) group.forEach((key) => changed.add(key));
  return Object.fromEntries([...changed].map((key) => [key, next[key]])) as PointChanges;
}

const CHANGE_KEYS: readonly string[] = [...Object.keys(TEXT_LIMITS), "schedule", "employeeCountRange", "lat", "lng"];

/** Lê points/{uid}.pendingEdit; null se não há pedido. */
export function readPointEdit(value: unknown, millis: (v: unknown) => number | null): PointEdit | null {
  if (typeof value !== "object" || value === null) return null;
  const { changes, requestedAt } = value as Record<string, unknown>;
  const at = millis(requestedAt);
  if (at === null || typeof changes !== "object" || changes === null) return null;
  return { changes: Object.fromEntries(Object.entries(changes).filter(([key]) => CHANGE_KEYS.includes(key))) as PointChanges, requestedAt: at };
}

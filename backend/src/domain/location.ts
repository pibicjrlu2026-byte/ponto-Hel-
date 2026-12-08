import { distanceMeters, isValidCoords, type Coords } from "./geo.js";

/** Uma leitura de GPS enviada pelo app. */
export type Fix = Coords & { accuracy: number; recordedAt: number };

export const LOCATION_LIMITS = {
  maxBatch: 50,
  /** Relógio do celular adiantado: tolera até 2 min. */
  maxFutureMs: 2 * 60_000,
  /** Leituras antigas demais não servem para emergência. */
  maxAgeMs: 30 * 60_000,
  /** Precisão pior que isso não ajuda a achar a pessoa. */
  maxAccuracyM: 1_000,
  /** ~250 km/h: acima disso é salto impossível (erro de GPS ou falsificação). */
  maxSpeedMps: 70,
} as const;

export type Rejection = "formato" | "futuro" | "antigo" | "impreciso" | "salto" | "fora_de_ordem";

export function parseFix(raw: unknown): Fix | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (!isValidCoords(r.lat, r.lng)) return null;
  const accuracy = typeof r.accuracy === "number" && r.accuracy >= 0 ? r.accuracy : NaN;
  const recordedAt = typeof r.recordedAt === "number" ? r.recordedAt : typeof r.recordedAt === "string" ? Date.parse(r.recordedAt) : NaN;
  if (!Number.isFinite(accuracy) || !Number.isFinite(recordedAt)) return null;
  return { lat: r.lat as number, lng: r.lng as number, accuracy, recordedAt };
}

/** Valida uma leitura contra o relógio do servidor e a última leitura aceita. */
export function checkFix(fix: Fix, now: number, previous: Fix | null): Rejection | null {
  if (fix.recordedAt > now + LOCATION_LIMITS.maxFutureMs) return "futuro";
  if (fix.recordedAt < now - LOCATION_LIMITS.maxAgeMs) return "antigo";
  if (fix.accuracy > LOCATION_LIMITS.maxAccuracyM) return "impreciso";
  if (previous) {
    if (fix.recordedAt <= previous.recordedAt) return "fora_de_ordem";
    const seconds = (fix.recordedAt - previous.recordedAt) / 1000;
    // Desconta a imprecisão das duas leituras antes de calcular a velocidade.
    const meters = Math.max(0, distanceMeters(previous, fix) - fix.accuracy - previous.accuracy);
    if (meters / seconds > LOCATION_LIMITS.maxSpeedMps) return "salto";
  }
  return null;
}

/** Filtra um lote: ordena pelo horário e aceita só leituras plausíveis em sequência. */
export function filterBatch(raw: unknown[], now: number, last: Fix | null): { accepted: Fix[]; rejected: Partial<Record<Rejection, number>> } {
  const rejected: Partial<Record<Rejection, number>> = {};
  const count = (r: Rejection) => (rejected[r] = (rejected[r] ?? 0) + 1);
  const fixes: Fix[] = [];
  for (const item of raw.slice(0, LOCATION_LIMITS.maxBatch)) {
    const f = parseFix(item);
    if (f) fixes.push(f);
    else count("formato");
  }
  fixes.sort((a, b) => a.recordedAt - b.recordedAt);
  const accepted: Fix[] = [];
  let previous = last;
  for (const f of fixes) {
    const why = checkFix(f, now, previous);
    if (why) count(why);
    else {
      accepted.push(f);
      previous = f;
    }
  }
  return { accepted, rejected };
}

import { distanceMeters, parseCoords, type Coords } from "../../shared/geo.js";

/** Uma leitura de GPS enviada pelo app. */
export type Fix = Coords & { accuracy: number; recordedAt: number };

const MINUTE_MS = 60_000;

export const LOCATION_LIMITS = {
  maxBatch: 50,
  /** Relógio do celular adiantado: tolera até 2 min. */
  maxFutureMs: 2 * MINUTE_MS,
  /** Leituras antigas demais não servem para emergência. */
  maxAgeMs: 30 * MINUTE_MS,
  /** Precisão pior que isso não ajuda a achar a pessoa. */
  maxAccuracyM: 1_000,
  /** ~250 km/h: acima disso é salto impossível (erro de GPS ou falsificação). */
  maxSpeedMps: 70,
} as const;

export type Rejection = "formato" | "futuro" | "antigo" | "impreciso" | "salto" | "fora_de_ordem";
export type RejectionCounts = Partial<Record<Rejection, number>>;

function parseTimestamp(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Date.parse(value);
  return Number.NaN;
}

export function parseFix(raw: unknown): Fix | null {
  const coords = parseCoords(raw);
  if (!coords) return null;
  const r = raw as { accuracy?: unknown; recordedAt?: unknown };
  const accuracy = typeof r.accuracy === "number" && r.accuracy >= 0 ? r.accuracy : Number.NaN;
  const recordedAt = parseTimestamp(r.recordedAt);
  if (!Number.isFinite(accuracy) || !Number.isFinite(recordedAt)) return null;
  return { ...coords, accuracy, recordedAt };
}

function isImpossibleJump(fix: Fix, previous: Fix): boolean {
  const seconds = (fix.recordedAt - previous.recordedAt) / 1000;
  // Desconta a imprecisão das duas leituras antes de calcular a velocidade.
  const meters = Math.max(0, distanceMeters(previous, fix) - fix.accuracy - previous.accuracy);
  return meters / seconds > LOCATION_LIMITS.maxSpeedMps;
}

/** Valida uma leitura contra o relógio do servidor e a última leitura aceita. */
export function checkFix(fix: Fix, now: number, previous: Fix | null): Rejection | null {
  if (fix.recordedAt > now + LOCATION_LIMITS.maxFutureMs) return "futuro";
  if (fix.recordedAt < now - LOCATION_LIMITS.maxAgeMs) return "antigo";
  if (fix.accuracy > LOCATION_LIMITS.maxAccuracyM) return "impreciso";
  if (!previous) return null;
  if (fix.recordedAt <= previous.recordedAt) return "fora_de_ordem";
  return isImpossibleJump(fix, previous) ? "salto" : null;
}

/** Filtra um lote: ordena pelo horário e aceita só leituras plausíveis em sequência. */
export function filterBatch(raw: unknown[], now: number, last: Fix | null): { accepted: Fix[]; rejected: RejectionCounts } {
  const rejected: RejectionCounts = {};
  const reject = (reason: Rejection) => (rejected[reason] = (rejected[reason] ?? 0) + 1);

  const fixes: Fix[] = [];
  for (const item of raw.slice(0, LOCATION_LIMITS.maxBatch)) {
    const fix = parseFix(item);
    if (fix) fixes.push(fix);
    else reject("formato");
  }
  fixes.sort((a, b) => a.recordedAt - b.recordedAt);

  const accepted: Fix[] = [];
  let previous = last;
  for (const fix of fixes) {
    const reason = checkFix(fix, now, previous);
    if (reason) {
      reject(reason);
      continue;
    }
    accepted.push(fix);
    previous = fix;
  }
  return { accepted, rejected };
}

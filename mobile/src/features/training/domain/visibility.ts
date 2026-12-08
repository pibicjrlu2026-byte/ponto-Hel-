import type { TrainingBadge } from "./types";

/** points/{uid}.training, gravado só pelo servidor. Datas em milissegundos. */
export type PointTrainingRecord = { version: number; completedAt: number; score: number; dueAt: number | null };

function toMillis(value: unknown): number | null {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  if (value && typeof (value as { toMillis?: unknown }).toMillis === "function") return (value as { toMillis(): number }).toMillis();
  return null;
}

/** Lê o campo training do ponto, venha a data como Timestamp do Firestore, número ou texto ISO. */
export function parsePointTraining(raw: unknown): PointTrainingRecord | null {
  if (typeof raw !== "object" || raw === null) return null;
  const t = raw as Record<string, unknown>;
  const completedAt = toMillis(t.completedAt);
  if (typeof t.version !== "number" || completedAt === null) return null;
  return { version: t.version, completedAt, score: typeof t.score === "number" ? t.score : 0, dueAt: toMillis(t.dueAt) };
}

/**
 * Mesma regra do servidor: o ponto só aparece no mapa com a formação
 * concluída e, se houver prazo de atualização, antes de ele vencer.
 */
export function isVisibleOnMap(training: PointTrainingRecord | null, now: number): training is PointTrainingRecord {
  return training !== null && (training.dueAt === null || now < training.dueAt);
}

/** Selo público calculado no aparelho, para quando os pontos vêm direto do Firestore. */
export function badgeFor(training: PointTrainingRecord | null, now: number): TrainingBadge | null {
  if (!isVisibleOnMap(training, now)) return null;
  return {
    version: training.version,
    completedAt: new Date(training.completedAt).toISOString(),
    status: training.dueAt === null ? "em_dia" : "atualizacao_pendente",
  };
}

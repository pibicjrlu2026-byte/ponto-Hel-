import { GRACE_DAYS, type Protocol } from "./protocol.js";

export const DAY_MS = 24 * 60 * 60_000;
/** Quanto tempo um ponto com selo fica no mapa depois de uma publicação: 48 horas. */
export const GRACE_MS = GRACE_DAYS * DAY_MS;

/** Gravado pelo servidor em points/{uid}.training: a conclusão mais nova da conta do ponto. */
export type PointTraining = { version: number; completedAt: number; score: number; dueAt: number | null };

/** Conclusão da conta do ponto, em points/{ponto}/trainees/{uid}. */
export type PersonTraining = { version: number; completedAt: number; score: number };

export type TrainingState = "nao_iniciada" | "em_dia" | "atualizacao_pendente" | "vencida";
export type TrainingStatus = { state: TrainingState; visibleOnMap: boolean; dueAt: number | null };

export type ProtocolVersionInfo = Pick<Protocol, "version" | "publishedAt">;

/** Selo mostrado no mapa: só existe para pontos visíveis. */
export type TrainingBadge = { version: number; completedAt: string; status: "em_dia" | "atualizacao_pendente" };

/**
 * Prazo para atualizar a formação, ou null se está em dia. O prazo gravado no
 * ponto vale para todos os protocolos no ar; sem ele, o do protocolo principal.
 */
function updateDeadline(training: PointTraining, current: ProtocolVersionInfo | null): number | null {
  if (training.dueAt !== null || !current || training.version >= current.version) return training.dueAt;
  return current.publishedAt + GRACE_MS;
}

/** Calculado a cada leitura: o ponto sai do mapa sozinho quando o prazo vence, sem tarefa agendada. */
export function computeTrainingStatus(training: PointTraining | null, current: ProtocolVersionInfo | null, now: number): TrainingStatus {
  if (!training) return { state: "nao_iniciada", visibleOnMap: false, dueAt: null };
  const dueAt = updateDeadline(training, current);
  if (dueAt === null) return { state: "em_dia", visibleOnMap: true, dueAt: null };
  return now < dueAt ? { state: "atualizacao_pendente", visibleOnMap: true, dueAt } : { state: "vencida", visibleOnMap: false, dueAt };
}

export function trainingBadge(training: PointTraining | null, now: number): TrainingBadge | null {
  const { state, visibleOnMap } = computeTrainingStatus(training, null, now);
  if (!training || !visibleOnMap) return null;
  return { version: training.version, completedAt: new Date(training.completedAt).toISOString(), status: state as TrainingBadge["status"] };
}

function toMillis(value: unknown): number | null {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number.isFinite(Date.parse(value)) ? Date.parse(value) : null;
  if (value && typeof (value as { toMillis?: unknown }).toMillis === "function") return (value as { toMillis(): number }).toMillis();
  return null;
}

/** Lê o campo training de um ponto, venha ele do Admin SDK (Timestamp) ou da API REST (texto ISO). */
export function parsePointTraining(raw: unknown): PointTraining | null {
  if (typeof raw !== "object" || raw === null) return null;
  const t = raw as Record<string, unknown>;
  const completedAt = toMillis(t.completedAt);
  if (typeof t.version !== "number" || completedAt === null) return null;
  return { version: t.version, completedAt, score: typeof t.score === "number" ? t.score : 0, dueAt: toMillis(t.dueAt) };
}

export function parsePersonTraining(raw: unknown): PersonTraining | null {
  const t = parsePointTraining(raw);
  return t && { version: t.version, completedAt: t.completedAt, score: t.score };
}

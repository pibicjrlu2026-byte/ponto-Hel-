import { formatDistance } from "@/shared/geo/geo";
import { TRACKING_MINUTES } from "./helpMessages";
import type { AlertStatus } from "./types";

/** Aproximação da vítima no app do estabelecimento (issue #107). */
export type ApproachStage = "longe" | "perto" | "chegou";
export type ApproachNotice = Exclude<ApproachStage, "longe">;

/** Raio em que o ponto recebe o aviso de que ela está chegando. */
export const NEAR_RADIUS_M = 150;
/** Mesmo raio de chegada do modo GPS da vítima. */
export const ARRIVED_RADIUS_M = 30;
/** Folga para não avisar de novo quando a leitura oscila na borda do raio. */
export const RADIUS_SLACK_M = 25;
/** Depois disso a posição na tela é marcada como antiga. */
export const STALE_AFTER_MS = 2 * 60_000;
/** Velocidade média de caminhada, a mesma da rota a pé. */
const WALK_SPEED_MPS = 1.3;
const MS_PER_MINUTE = 60_000;
const SECONDS_PER_MINUTE = 60;

const ORDER: Record<ApproachStage, number> = { longe: 0, perto: 1, chegou: 2 };
const RADIUS: Record<ApproachNotice, number> = { perto: NEAR_RADIUS_M, chegou: ARRIVED_RADIUS_M };

/** Vibração curta e discreta; a chegada vibra um pouco mais. */
export const APPROACH_VIBRATION_MS: Record<ApproachNotice, number[]> = { perto: [0, 300, 150, 300], chegou: [0, 500, 200, 500, 200, 500] };

export const APPROACH_ANNOUNCEMENT: Record<ApproachNotice, string> = {
  perto: "A pessoa que pediu ajuda está a menos de 150 metros.",
  chegou: "A pessoa que pediu ajuda chegou ao ponto.",
};

function rawStage(distanceM: number): ApproachStage {
  if (distanceM <= ARRIVED_RADIUS_M) return "chegou";
  return distanceM <= NEAR_RADIUS_M ? "perto" : "longe";
}

/**
 * Etapa atual. Para voltar a uma etapa mais distante ela precisa sair do raio
 * com folga, senão o GPS oscilando na borda faria o aviso repetir.
 */
export function stageFor(distanceM: number, previous: ApproachStage | null): ApproachStage {
  const next = rawStage(distanceM);
  if (!previous || ORDER[next] >= ORDER[previous]) return next;
  const radius = RADIUS[previous as ApproachNotice];
  return distanceM <= radius + RADIUS_SLACK_M ? previous : next;
}

/** Só avisa ao entrar numa etapa mais perto; a primeira leitura não avisa (o push já avisou). */
export function noticeFor(previous: ApproachStage | null, next: ApproachStage): ApproachNotice | null {
  if (!previous || next === "longe" || ORDER[next] <= ORDER[previous]) return null;
  return next;
}

export const walkingEtaSeconds = (distanceM: number) => Math.max(0, distanceM) / WALK_SPEED_MPS;

/** O trajeto é compartilhado por 30 min depois do pedido; encerrado o alerta, para. */
export function isTrackingActive(alert: { status: AlertStatus; createdAt: Date | null }, now: number): boolean {
  if (alert.status === "closed") return false;
  return !alert.createdAt || now - alert.createdAt.getTime() < TRACKING_MINUTES * MS_PER_MINUTE;
}

/** "A 420 m, cerca de 6 min a pé", sem o nome dela (issue #108). */
export function approachText(distanceM: number, stage: ApproachStage): string {
  if (stage === "chegou") return "Ela chegou ao ponto.";
  const min = Math.max(1, Math.round(walkingEtaSeconds(distanceM) / SECONDS_PER_MINUTE));
  const where = `A ${formatDistance(distanceM)}, cerca de ${min} min a pé.`;
  return stage === "perto" ? `Está chegando. ${where}` : where;
}

/** "Posição de 3 min atrás" quando o último lote é antigo. */
export function staleText(recordedAt: number | null, now: number): string | null {
  if (recordedAt === null || now - recordedAt < STALE_AFTER_MS) return null;
  return `Posição de ${Math.round((now - recordedAt) / MS_PER_MINUTE)} min atrás.`;
}

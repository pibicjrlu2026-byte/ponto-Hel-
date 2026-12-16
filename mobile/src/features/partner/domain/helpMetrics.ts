import type { IncomingAlert } from "@/features/alerts/domain/types";

/** Janela das métricas recentes do ponto. */
export const RECENT_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export type HelpMetrics = {
  /** Novos ou em atendimento: o que pede ação agora. */
  waiting: number;
  /** Encerrados com acolhimento ou encaminhamento (sem "não foi possível falar" nem cancelados por ela). */
  helped: number;
  /** Alertas recebidos nos últimos 30 dias. */
  recent: number;
  total: number;
};

/** Depois de um dia o servidor dá o pedido por encerrado: ninguém mais está a caminho. */
const stillOpen = (a: IncomingAlert, now: number) => a.toType === "company" && a.status !== "closed" && (a.createdAt === null || now - a.createdAt.getTime() < DAY_MS);

/** Alertas que ainda pedem ação do ponto, do mais novo ao mais antigo. */
export function waitingAlerts(alerts: readonly IncomingAlert[], now: number): IncomingAlert[] {
  return alerts.filter((a) => stillOpen(a, now));
}

/** Métricas de auxílio do ponto, a partir dos alertas que ele recebeu. */
export function helpMetrics(alerts: readonly IncomingAlert[], now: number): HelpMetrics {
  const mine = alerts.filter((a) => a.toType === "company");
  return {
    waiting: waitingAlerts(mine, now).length,
    helped: mine.filter((a) => a.status === "closed" && !a.closedBySender && a.outcomeType !== null && a.outcomeType !== "sem_contato").length,
    recent: mine.filter((a) => a.createdAt !== null && now - a.createdAt.getTime() <= RECENT_DAYS * DAY_MS).length,
    total: mine.length,
  };
}

/**
 * Primeiro acesso do ponto com cadastro: a formação ainda não foi iniciada.
 * O início leva direto para ela uma vez por abertura do app.
 */
export const shouldOpenTraining = (state: string | null | undefined, alreadyOpened: boolean): boolean => state === "nao_iniciada" && !alreadyOpened;

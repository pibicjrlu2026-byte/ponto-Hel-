import { TRACKING_MINUTES } from "./helpMessages";
import type { SentRequest } from "./history";

const MS_PER_MINUTE = 60_000;

/**
 * Pedido de ajuda em andamento, do lado de quem pediu: o código do ponto
 * (issue #106) e a chave do pedido, para ela poder cancelar (issue #146).
 * pointId é null quando só os contatos foram avisados.
 */
export type ActiveHelp = {
  key: string;
  pointId: string | null;
  pointName: string | null;
  startedAt: number;
  /** O ponto confirmou que viu o pedido (ou já registrou a chegada dela). */
  acknowledged?: boolean;
};

type SentHelp = { key: string; sent: number; pointId: string | null };

/** O pedido que acabou de sair; null se ninguém foi avisado. */
export function activeHelpFrom(result: SentHelp, point: { id: string; name: string } | null, now: number): ActiveHelp | null {
  if (result.sent <= 0) return null;
  return { key: result.key, pointId: result.pointId, pointName: result.pointId && result.pointId === point?.id ? point.name : null, startedAt: now };
}

/** O cartão some junto com o compartilhamento do trajeto (30 min). */
export const isHelpActive = (help: ActiveHelp | null, now: number): help is ActiveHelp =>
  help !== null && now - help.startedAt < TRACKING_MINUTES * MS_PER_MINUTE;

type Listener = () => void;

/** Guarda o pedido em andamento na memória (some ao fechar o app, como o trajeto). */
export function createActiveHelpStore() {
  return createMemoryStore<ActiveHelp>();
}

/** Valor em memória com aviso a quem observa (useSyncExternalStore). */
export function createMemoryStore<T>() {
  let current: T | null = null;
  const listeners = new Set<Listener>();
  const emit = () => listeners.forEach((l) => l());
  return {
    get: () => current,
    set(value: T | null) {
      current = value;
      emit();
    },
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export type ActiveHelpStore = ReturnType<typeof createActiveHelpStore>;
export const activeHelpStore = createActiveHelpStore();

/** O pedido mais recente do histórico que ainda vale: volta para a tela quando o app é reaberto. */
export function activeHelpFromHistory(requests: SentRequest[], now: number): ActiveHelp | null {
  const running = requests
    .filter((r) => (r.state === "open" || r.state === "acknowledged") && r.createdAtMs !== null)
    .sort((a, b) => b.createdAtMs! - a.createdAtMs!)[0];
  if (!running) return null;
  const help: ActiveHelp = {
    key: running.key,
    pointId: running.point?.pointId ?? null,
    pointName: running.point?.pointName ?? null,
    startedAt: running.createdAtMs!,
    ...(running.point?.status === "acknowledged" ? { acknowledged: true } : {}),
  };
  return isHelpActive(help, now) ? help : null;
}

/** Situação do alerta no ponto, do jeito que quem pediu precisa saber. */
export type PointAlertStatus = { status: "open" | "acknowledged" | "closed"; arrived: boolean };

/**
 * O alerta do ponto terminou (por ela ou pelo ponto). attended: o ponto chegou a
 * responder; só assim faz sentido perguntar como foi o atendimento.
 */
export type FinishedHelp = { alertId: string; pointName: string | null; attended?: boolean; closedByPoint?: boolean };
export const finishedHelpStore = createMemoryStore<FinishedHelp>();

/** O ID do alerta do ponto é a chave do pedido + o uid do ponto. */
export const pointAlertId = (help: Pick<ActiveHelp, "key" | "pointId">): string | null => (help.pointId ? `${help.key}_${help.pointId}` : null);

/** O trajeto está mesmo sendo enviado (sem permissão de localização, não está). */
export const trackingStore = createMemoryStore<true>();

export function finishedFrom(help: Pick<ActiveHelp, "key" | "pointId" | "pointName" | "acknowledged">): FinishedHelp | null {
  return help.pointId ? { alertId: pointAlertId(help)!, pointName: help.pointName, ...(help.acknowledged ? { attended: true } : {}) } : null;
}

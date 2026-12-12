import { TRACKING_MINUTES } from "./helpMessages";

const MS_PER_MINUTE = 60_000;

/**
 * Pedido de ajuda em andamento, do lado de quem pediu: o código do ponto
 * (issue #106) e a chave do pedido, para ela poder cancelar (issue #146).
 * pointId é null quando só os contatos foram avisados.
 */
export type ActiveHelp = { key: string; pointId: string | null; pointName: string | null; startedAt: number };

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

/** Ela encerrou o alerta do ponto: pede a avaliação do atendimento (opcional). */
export type FinishedHelp = { alertId: string; pointName: string | null };
export const finishedHelpStore = createMemoryStore<FinishedHelp>();

/** O ID do alerta do ponto é a chave do pedido + o uid do ponto. */
export function finishedFrom(help: Pick<ActiveHelp, "key" | "pointId" | "pointName">): FinishedHelp | null {
  return help.pointId ? { alertId: `${help.key}_${help.pointId}`, pointName: help.pointName } : null;
}

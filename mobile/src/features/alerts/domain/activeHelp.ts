import { TRACKING_MINUTES } from "./helpMessages";

const MS_PER_MINUTE = 60_000;

/** Pedido de ajuda em andamento, do lado de quem pediu (para mostrar o código do ponto). */
export type ActiveHelp = { pointId: string; pointName: string | null; startedAt: number };

/** O cartão some junto com o compartilhamento do trajeto (30 min). */
export const isHelpActive = (help: ActiveHelp | null, now: number): help is ActiveHelp =>
  help !== null && now - help.startedAt < TRACKING_MINUTES * MS_PER_MINUTE;

type Listener = () => void;

/** Guarda o pedido em andamento na memória (some ao fechar o app, como o trajeto). */
export function createActiveHelpStore() {
  let current: ActiveHelp | null = null;
  const listeners = new Set<Listener>();
  const emit = () => listeners.forEach((l) => l());
  return {
    get: () => current,
    set(help: ActiveHelp | null) {
      current = help;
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

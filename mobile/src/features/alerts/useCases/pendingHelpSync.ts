import type { PendingHelp } from "../domain/pendingHelp";

/** De quanto em quanto tempo tenta de novo enquanto há pedido guardado. */
export const RETRY_MS = 15_000;

export type PendingSyncDeps = {
  flush: () => Promise<unknown>;
  store: { get: () => PendingHelp | null; load: () => Promise<PendingHelp | null>; subscribe: (l: () => void) => () => void };
  /** AppState do React Native (ou um falso nos testes). */
  onForeground: (listener: () => void) => () => void;
  setInterval: (fn: () => void, ms: number) => unknown;
  clearInterval: (id: unknown) => void;
};

/**
 * Reenvia o pedido guardado (issue #75): ao abrir o app, ao voltar para o
 * primeiro plano e a cada RETRY_MS enquanto houver pedido. Sem biblioteca de
 * rede nativa: tentar é barato e funciona com qualquer tipo de conexão. Roda
 * também com a calculadora na tela, sem mostrar nada.
 */
export function startPendingHelpSync(deps: PendingSyncDeps): () => void {
  let timer: unknown = null;
  let stopped = false;
  const tick = () => {
    if (!stopped) void deps.flush().catch(() => undefined);
  };
  const sync = () => {
    const pending = deps.store.get() !== null;
    if (pending && timer === null) timer = deps.setInterval(tick, RETRY_MS);
    if (!pending && timer !== null) {
      deps.clearInterval(timer);
      timer = null;
    }
  };
  const unsubscribe = deps.store.subscribe(sync);
  const offForeground = deps.onForeground(tick);
  void deps.store.load().then(() => {
    sync();
    tick();
  });
  return () => {
    stopped = true;
    unsubscribe();
    offForeground();
    if (timer !== null) deps.clearInterval(timer);
    timer = null;
  };
}

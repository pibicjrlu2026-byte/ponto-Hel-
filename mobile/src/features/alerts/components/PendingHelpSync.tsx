import { useEffect } from "react";
import { AppState } from "react-native";
import { pendingHelpStore } from "../data/pendingHelpStore";
import { helpQueue } from "../useCases/helpService";
import { startPendingHelpSync, type PendingSyncDeps } from "../useCases/pendingHelpSync";

const onForeground = (listener: () => void) => {
  const sub = AppState.addEventListener("change", (s) => s === "active" && listener());
  return () => sub.remove();
};

type Props = { store?: PendingSyncDeps["store"]; flush?: PendingSyncDeps["flush"] };

/**
 * Reenvia o alerta guardado (issue #75). Fica fora do disfarce no layout: com
 * a calculadora na tela o alerta também sai, sem mostrar nada. Fila e envio
 * entram por injeção (padrão: a fila do aparelho e a do pedido de ajuda).
 */
export function PendingHelpSync({ store = pendingHelpStore, flush = helpQueue.flush }: Props) {
  useEffect(
    () =>
      startPendingHelpSync({
        flush,
        store,
        onForeground,
        setInterval: (fn, ms) => setInterval(fn, ms),
        clearInterval: (id) => clearInterval(id as ReturnType<typeof setInterval>),
      }),
    [store, flush],
  );
  return null;
}

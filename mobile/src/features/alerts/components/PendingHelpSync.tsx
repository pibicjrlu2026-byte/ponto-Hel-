import { useEffect } from "react";
import { AppState } from "react-native";
import { pendingHelpStore } from "../data/pendingHelpStore";
import { helpQueue } from "../useCases/helpService";
import { startPendingHelpSync } from "../useCases/pendingHelpSync";

/**
 * Reenvia o alerta guardado (issue #75). Fica fora do disfarce no layout: com
 * a calculadora na tela o alerta também sai, sem mostrar nada.
 */
export function PendingHelpSync() {
  useEffect(
    () =>
      startPendingHelpSync({
        flush: helpQueue.flush,
        store: pendingHelpStore,
        onForeground: (listener) => {
          const sub = AppState.addEventListener("change", (s) => s === "active" && listener());
          return () => sub.remove();
        },
        setInterval: (fn, ms) => setInterval(fn, ms),
        clearInterval: (id) => clearInterval(id as ReturnType<typeof setInterval>),
      }),
    [],
  );
  return null;
}

import { useState } from "react";
import { Linking } from "react-native";
import { initialCalc, press, type CalcState } from "../domain/calculator";
import { dialShortcut } from "../domain/dialShortcut";
import type { LockService } from "../domain/lockService";
import { useLockService } from "./LockServiceContext";

/** Abre o discador com o número (ela ainda confirma a ligação lá). */
const openDialer = (number: string) => Linking.openURL(`tel:${number}`).catch(() => undefined);

type Options = { lock?: LockService; dial?: (number: string) => unknown };

/**
 * Calculadora que abre o app quando o que foi digitado antes do "=" é o
 * código. Errar não mostra nada: a conta aparece normalmente. "190" ou "180"
 * e "=" abre o discador (issue #145). As regras do código ficam no LockService.
 */
export function useCalculatorUnlock(onUnlock: () => void, { lock, dial = openDialer }: Options = {}) {
  const fromContext = useLockService();
  const service = lock ?? fromContext;
  const [state, setState] = useState<CalcState>(initialCalc);
  const [checking, setChecking] = useState(false);

  async function onKey(key: string) {
    if (key === "=") {
      const number = dialShortcut(state.typed);
      if (number) {
        setState((s) => press(s, key));
        void dial(number);
        return;
      }
    }
    if (key === "=" && service.isAttempt(state.typed) && !checking) {
      setChecking(true);
      const result = await service.unlock(state.typed);
      setChecking(false);
      if (result.ok) {
        setState(initialCalc);
        onUnlock();
        return;
      }
    }
    setState((s) => press(s, key));
  }

  return { display: state.display, onKey };
}

import { useState } from "react";
import { secureDisguiseCodeStore, safeCheck, type DisguiseCodeStore } from "../data/disguiseCodeStore";
import { initialCalc, press, type CalcState } from "../domain/calculator";
import { CODE_MIN } from "../domain/disguiseCode";

/**
 * Calculadora que abre o app quando o que foi digitado antes do "=" é o
 * código. Errar não mostra nada: a conta aparece normalmente.
 */
export function useCalculatorUnlock(onUnlock: () => void, store: DisguiseCodeStore = secureDisguiseCodeStore) {
  const [state, setState] = useState<CalcState>(initialCalc);
  const [checking, setChecking] = useState(false);

  async function onKey(key: string) {
    if (key === "=" && state.typed.length >= CODE_MIN && !checking) {
      setChecking(true);
      const result = await safeCheck(store, state.typed);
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

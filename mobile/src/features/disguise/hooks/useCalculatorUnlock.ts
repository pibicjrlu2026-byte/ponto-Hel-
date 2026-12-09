import { useState } from "react";
import { Linking } from "react-native";
import { secureDisguiseCodeStore, safeCheck, type DisguiseCodeStore } from "../data/disguiseCodeStore";
import { initialCalc, press, type CalcState } from "../domain/calculator";
import { dialShortcut } from "../domain/dialShortcut";
import { CODE_MIN } from "../domain/disguiseCode";

/** Abre o discador com o número (ela ainda confirma a ligação lá). */
const openDialer = (number: string) => Linking.openURL(`tel:${number}`).catch(() => undefined);

type Options = { store?: DisguiseCodeStore; dial?: (number: string) => unknown };

/**
 * Calculadora que abre o app quando o que foi digitado antes do "=" é o
 * código. Errar não mostra nada: a conta aparece normalmente. "190" ou "180"
 * e "=" abre o discador (issue #145).
 */
export function useCalculatorUnlock(onUnlock: () => void, { store = secureDisguiseCodeStore, dial = openDialer }: Options = {}) {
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

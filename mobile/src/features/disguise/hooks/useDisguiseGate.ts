import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { secureDisguiseCodeStore, type DisguiseCodeStore } from "../data/disguiseCodeStore";

export type Gate = "loading" | "setup" | "locked" | "open";

/**
 * O app sempre abre disfarçado e volta ao disfarce ao ir para segundo plano.
 * Sem código salvo, pede para criar um antes de qualquer outra tela.
 */
export function useDisguiseGate(store: DisguiseCodeStore = secureDisguiseCodeStore) {
  const [gate, setGate] = useState<Gate>("loading");

  useEffect(() => {
    void store.isConfigured().then((ok) => setGate(ok ? "locked" : "setup"));
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") setGate((g) => (g === "open" ? "locked" : g));
    });
    return () => sub.remove();
  }, [store]);

  return { gate, open: () => setGate("open") };
}

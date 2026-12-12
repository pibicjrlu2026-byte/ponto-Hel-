import { usePathname } from "expo-router";
import { useEffect } from "react";
import { setCurrentScreen } from "./errorReporter";

/** Guarda só o caminho da tela atual, para o relato de falha dizer onde aconteceu. */
export function ScreenTracker() {
  const path = usePathname();
  useEffect(() => setCurrentScreen(path), [path]);
  return null;
}

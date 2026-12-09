import { allowScreenCaptureAsync, preventScreenCaptureAsync } from "expo-screen-capture";
import { useEffect, useRef } from "react";
import { AppState, type NativeEventSubscription } from "react-native";

const KEY = "disfarce";
const ignore = () => undefined;

/**
 * Bloqueia print e gravação de tela enquanto `protect` (issue #140). No Android
 * isso também esconde a miniatura nos apps recentes. Ao trancar fora do app, a
 * proteção só sai quando ela volta e a calculadora já está na tela.
 */
export function useScreenCaptureGuard(protect: boolean) {
  const pending = useRef<NativeEventSubscription | null>(null);

  useEffect(() => {
    if (!protect) return;
    pending.current?.remove();
    pending.current = null;
    void preventScreenCaptureAsync(KEY).catch(ignore);
    return () => {
      const allow = () => void allowScreenCaptureAsync(KEY).catch(ignore);
      if (AppState.currentState === "active") return allow();
      pending.current = AppState.addEventListener("change", (s) => {
        if (s !== "active") return;
        pending.current?.remove();
        pending.current = null;
        allow();
      });
    };
  }, [protect]);

  useEffect(() => () => pending.current?.remove(), []);
}

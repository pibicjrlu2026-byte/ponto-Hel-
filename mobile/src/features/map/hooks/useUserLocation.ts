import { useCallback, useEffect, useRef, useState } from "react";
import type { Coordinates } from "@/shared/geo/geo";
import { showAlert } from "@/shared/ui/appAlert";
import { expoLocationProvider } from "../data/expoLocationProvider";
import type { LocationProvider } from "../domain/location";

export type UserLocationState =
  | { status: "loading" }
  | { status: "denied"; canAskAgain: boolean }
  | { status: "unavailable" }
  | { status: "ready"; coords: Coordinates };

export const LOCATION_RATIONALE = {
  title: "Usar sua localização",
  message: "Para mostrar o ponto mais perto e guiar até ele. Só com o app aberto; nada fica guardado no celular.",
};

function explainLocation(): Promise<void> {
  return new Promise((resolve) => {
    showAlert(LOCATION_RATIONALE.title, LOCATION_RATIONALE.message, [{ text: "Continuar", onPress: () => resolve() }], {
      cancelable: true,
      onDismiss: () => resolve(),
    });
  });
}

async function foregroundPermission(provider: LocationProvider, explain: () => Promise<void>, askIfNeeded: boolean) {
  const permission = await provider.permission();
  if (permission.granted || !permission.canAskAgain || !askIfNeeded) return permission;
  // Primeira vez: explica antes de o Android perguntar (issue #158).
  if (permission.undetermined) await explain();
  return provider.requestPermission();
}

/**
 * Localização em primeiro plano. Consulta o estado da permissão antes de pedir
 * e só mostra o pedido do sistema quando ele ainda não foi respondido (issue #71).
 * A posição vem de um LocationProvider (por padrão, o GPS único do app, issue #44).
 */
export function useUserLocation(provider: LocationProvider = expoLocationProvider, explain: () => Promise<void> = explainLocation) {
  const [state, setState] = useState<UserLocationState>({ status: "loading" });
  const unsubscribe = useRef<(() => void) | null>(null);

  const stopWatching = () => {
    unsubscribe.current?.();
    unsubscribe.current = null;
  };

  const load = useCallback(
    async (askIfNeeded: boolean) => {
      stopWatching();
      setState({ status: "loading" });
      try {
        const permission = await foregroundPermission(provider, explain, askIfNeeded);
        if (!permission.granted) {
          setState({ status: "denied", canAskAgain: permission.canAskAgain });
          return;
        }
        const lastKnown = await provider.lastKnown();
        if (lastKnown) setState({ status: "ready", coords: lastKnown });
        unsubscribe.current = provider.watch((coords) => setState({ status: "ready", coords }));
        await provider.restart();
        if (!lastKnown) setState({ status: "ready", coords: await provider.current() });
      } catch {
        setState((s) => (s.status === "ready" ? s : { status: "unavailable" }));
      }
    },
    [provider, explain],
  );

  useEffect(() => {
    void load(true);
    return stopWatching;
  }, [load]);

  const coords = state.status === "ready" ? state.coords : null;
  return { state, coords, retry: () => load(true) };
}

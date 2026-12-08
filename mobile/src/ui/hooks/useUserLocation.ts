import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Coordinates } from "@/domain/geo";
import { restartLocation, subscribeLocation } from "@/services/location";

type State =
  | { status: "loading" }
  | { status: "denied"; canAskAgain: boolean }
  | { status: "unavailable"; message: string }
  | { status: "ready"; coords: Coordinates };

/**
 * Localização em primeiro plano. Consulta o estado da permissão antes de pedir
 * e só mostra o pedido do sistema quando ele ainda não foi respondido (issue #71).
 * O acompanhamento usa o GPS único do app (services/location, issue #44).
 */
export function useUserLocation() {
  const [state, setState] = useState<State>({ status: "loading" });
  const unsubscribe = useRef<(() => void) | null>(null);

  const load = useCallback(async (askIfNeeded: boolean) => {
    unsubscribe.current?.();
    unsubscribe.current = null;
    setState({ status: "loading" });
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted && permission.canAskAgain && askIfNeeded) {
        permission = await Location.requestForegroundPermissionsAsync();
      }
      if (!permission.granted) {
        setState({ status: "denied", canAskAgain: permission.canAskAgain });
        return;
      }
      const lastKnown = await Location.getLastKnownPositionAsync();
      if (lastKnown) setState({ status: "ready", coords: lastKnown.coords });
      unsubscribe.current = subscribeLocation((p) => setState({ status: "ready", coords: { latitude: p.latitude, longitude: p.longitude } }));
      await restartLocation();
      if (!lastKnown) {
        const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        setState({ status: "ready", coords: current.coords });
      }
    } catch (e) {
      setState((s) =>
        s.status === "ready" ? s : { status: "unavailable", message: e instanceof Error ? e.message : "Não foi possível obter a localização." },
      );
    }
  }, []);

  useEffect(() => {
    void load(true);
    return () => {
      unsubscribe.current?.();
      unsubscribe.current = null;
    };
  }, [load]);

  return { state, retry: () => load(true) };
}

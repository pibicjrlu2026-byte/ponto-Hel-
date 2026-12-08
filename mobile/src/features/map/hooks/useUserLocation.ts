import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Coordinates } from "@/shared/geo/geo";
import { restartLocation, subscribeLocation } from "@/shared/location/locationWatcher";

export type UserLocationState =
  | { status: "loading" }
  | { status: "denied"; canAskAgain: boolean }
  | { status: "unavailable" }
  | { status: "ready"; coords: Coordinates };

const toCoords = ({ latitude, longitude }: Coordinates): Coordinates => ({ latitude, longitude });

async function foregroundPermission(askIfNeeded: boolean) {
  const permission = await Location.getForegroundPermissionsAsync();
  if (permission.granted || !permission.canAskAgain || !askIfNeeded) return permission;
  return Location.requestForegroundPermissionsAsync();
}

/**
 * Localização em primeiro plano. Consulta o estado da permissão antes de pedir
 * e só mostra o pedido do sistema quando ele ainda não foi respondido (issue #71).
 * O acompanhamento usa o GPS único do app (shared/location, issue #44).
 */
export function useUserLocation() {
  const [state, setState] = useState<UserLocationState>({ status: "loading" });
  const unsubscribe = useRef<(() => void) | null>(null);

  const stopWatching = () => {
    unsubscribe.current?.();
    unsubscribe.current = null;
  };

  const load = useCallback(async (askIfNeeded: boolean) => {
    stopWatching();
    setState({ status: "loading" });
    try {
      const permission = await foregroundPermission(askIfNeeded);
      if (!permission.granted) {
        setState({ status: "denied", canAskAgain: permission.canAskAgain });
        return;
      }
      const lastKnown = await Location.getLastKnownPositionAsync();
      if (lastKnown) setState({ status: "ready", coords: toCoords(lastKnown.coords) });
      unsubscribe.current = subscribeLocation((p) => setState({ status: "ready", coords: toCoords(p) }));
      await restartLocation();
      if (!lastKnown) {
        const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        setState({ status: "ready", coords: toCoords(current.coords) });
      }
    } catch {
      setState((s) => (s.status === "ready" ? s : { status: "unavailable" }));
    }
  }, []);

  useEffect(() => {
    void load(true);
    return stopWatching;
  }, [load]);

  const coords = state.status === "ready" ? state.coords : null;
  return { state, coords, retry: () => load(true) };
}

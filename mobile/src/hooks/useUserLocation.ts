import * as Location from "expo-location";
import { useCallback, useEffect, useState } from "react";
import type { Coordinates } from "@/lib/geo";

type State =
  | { status: "loading" }
  | { status: "denied"; canAskAgain: boolean }
  | { status: "unavailable"; message: string }
  | { status: "ready"; coords: Coordinates };

/**
 * Localização em primeiro plano. Consulta o estado da permissão antes de pedir
 * e só mostra o pedido do sistema quando ele ainda não foi respondido (issue #71).
 */
export function useUserLocation() {
  const [state, setState] = useState<State>({ status: "loading" });

  const load = useCallback(async (askIfNeeded: boolean) => {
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
      const last = await Location.getLastKnownPositionAsync();
      if (last) setState({ status: "ready", coords: last.coords });
      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setState({ status: "ready", coords: current.coords });
    } catch (e) {
      setState({
        status: "unavailable",
        message: e instanceof Error ? e.message : "Não foi possível obter a localização.",
      });
    }
  }, []);

  useEffect(() => {
    void load(true);
  }, [load]);

  return { state, retry: () => load(true) };
}

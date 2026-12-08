import { useCallback, useEffect, useState } from "react";
import { fetchSafePoints, type SafePointsSource } from "../data/safePointsSource";
import type { SafePoint } from "../domain/types";

export type SafePointsState = { status: "loading" } | { status: "error" } | { status: "ready"; points: SafePoint[] };

export function useSafePoints(source: SafePointsSource = fetchSafePoints) {
  const [state, setState] = useState<SafePointsState>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      setState({ status: "ready", points: await source() });
    } catch {
      setState({ status: "error" });
    }
  }, [source]);

  useEffect(() => {
    void load();
  }, [load]);

  return { state, reload: load };
}

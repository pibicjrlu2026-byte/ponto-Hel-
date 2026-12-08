import { useCallback, useEffect, useState } from "react";
import { fetchSafePoints, type SafePoint } from "@/data/points";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; points: SafePoint[] };

export function useSafePoints() {
  const [state, setState] = useState<State>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      setState({ status: "ready", points: await fetchSafePoints() });
    } catch (e) {
      setState({
        status: "error",
        message: e instanceof Error ? e.message : "Não foi possível carregar os pontos.",
      });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { state, reload: load };
}

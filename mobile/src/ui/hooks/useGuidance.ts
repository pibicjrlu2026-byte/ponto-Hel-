import { useCallback, useEffect, useRef, useState } from "react";
import type { Coordinates } from "@/domain/geo";
import { routeProgress, shouldReroute, type RouteProgress, type WalkingRoute } from "@/domain/route";
import { planRoute } from "@/services/navigation";

export type Destination = Coordinates & { id: string; name: string };

export type Guidance =
  | { status: "idle" }
  | { status: "loading"; to: Destination }
  | { status: "active"; to: Destination; route: WalkingRoute; progress: RouteProgress }
  | { status: "error"; to: Destination; message: string };

/**
 * Modo GPS até o ponto (issue #58): pede a rota, acompanha a posição, avisa a
 * próxima virada, recalcula quando a pessoa sai do caminho e percebe a chegada.
 */
export function useGuidance(me: Coordinates | null) {
  const [state, setState] = useState<Guidance>({ status: "idle" });
  const lastReroute = useRef(0);
  const rerouting = useRef(false);
  const meRef = useRef(me);
  meRef.current = me;

  const load = useCallback(async (to: Destination) => {
    const from = meRef.current;
    if (!from) {
      setState({ status: "error", to, message: "Esperando a sua localização para traçar a rota." });
      return;
    }
    setState((s) => (s.status === "active" ? s : { status: "loading", to }));
    try {
      const route = await planRoute(from, to);
      lastReroute.current = Date.now();
      setState((s) => (s.status === "idle" ? s : { status: "active", to, route, progress: routeProgress(route, from) }));
    } catch {
      setState((s) => (s.status === "idle" ? s : { status: "error", to, message: "Não foi possível traçar a rota." }));
    }
  }, []);

  const start = useCallback((to: Destination) => void load(to), [load]);
  const stop = useCallback(() => setState({ status: "idle" }), []);

  // A cada nova posição: atualiza o progresso e recalcula se saiu da rota.
  const stateRef = useRef(state);
  stateRef.current = state;
  useEffect(() => {
    const s = stateRef.current;
    if (!me || s.status !== "active") return;
    const progress = routeProgress(s.route, me);
    setState({ ...s, progress });
    if (!rerouting.current && shouldReroute(progress, lastReroute.current, Date.now())) {
      rerouting.current = true;
      lastReroute.current = Date.now();
      void load(s.to).finally(() => {
        rerouting.current = false;
      });
    }
  }, [me, load]);

  return { state, start, stop };
}

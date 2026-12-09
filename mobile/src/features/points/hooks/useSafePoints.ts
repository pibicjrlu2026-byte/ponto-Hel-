import { useCallback, useEffect, useRef, useState } from "react";
import { securePointsCache, type PointsCacheStore } from "../data/pointsCacheStore";
import { fetchSafePoints, type SafePointsSource } from "../data/safePointsSource";
import type { SafePoint } from "../domain/types";

/**
 * offlineSince: a lista veio do aparelho porque a busca falhou (sem internet);
 * é a hora em que ela chegou pela última vez (issue #75).
 */
export type SafePointsState = { status: "loading" } | { status: "error" } | { status: "ready"; points: SafePoint[]; offlineSince?: number };

/**
 * Pontos aprovados. A lista guardada no aparelho aparece na hora, enquanto a
 * nova é buscada; se a busca falhar, o mapa fica com ela e diz de quando é.
 */
export function useSafePoints(source: SafePointsSource = fetchSafePoints, cache: PointsCacheStore = securePointsCache, now: () => number = Date.now) {
  const [state, setState] = useState<SafePointsState>({ status: "loading" });
  const fresh = useRef(false);

  const load = useCallback(async () => {
    fresh.current = false;
    setState((s) => (s.status === "ready" ? { status: "ready", points: s.points } : { status: "loading" }));
    const saved = cache.load().catch(() => null);
    void saved.then((c) => {
      // Mostra a lista guardada só enquanto a nova não chega.
      if (c && !fresh.current) setState((s) => (s.status === "ready" ? s : { status: "ready", points: c.points }));
    });
    try {
      const points = await source();
      fresh.current = true;
      setState({ status: "ready", points });
      await cache.save(points, now());
    } catch {
      fresh.current = true;
      const c = await saved;
      setState(c ? { status: "ready", points: c.points, offlineSince: c.savedAt } : { status: "error" });
    }
  }, [source, cache, now]);

  useEffect(() => {
    void load();
  }, [load]);

  return { state, reload: load };
}

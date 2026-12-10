import { useCallback, useEffect, useRef, useState } from "react";
import type { Coordinates } from "@/shared/geo/geo";
import { securePointsCache } from "../data/pointsCacheStore";
import { fetchSafePoints } from "../data/safePointsSource";
import type { PointsCacheStore, SafePointsSource } from "../domain/ports";
import { shouldRefetch } from "../domain/proximity";
import type { SafePoint } from "../domain/types";

/**
 * offlineSince: a lista veio do aparelho porque a busca falhou (sem internet);
 * é a hora em que ela chegou pela última vez (issue #75).
 */
export type SafePointsState = { status: "loading" } | { status: "error" } | { status: "ready"; points: SafePoint[]; offlineSince?: number };

/**
 * Pontos aprovados em volta dela (issue #177). A lista guardada no aparelho
 * aparece na hora, enquanto a nova é buscada; se a busca falhar, o mapa fica
 * com ela e diz de quando é. Busca de novo quando a posição chega e quando ela
 * anda mais de 500 m, não a cada leitura do GPS.
 */
export function useSafePoints(
  near: Coordinates | null,
  source: SafePointsSource = fetchSafePoints,
  cache: PointsCacheStore = securePointsCache,
  now: () => number = Date.now,
) {
  const [state, setState] = useState<SafePointsState>({ status: "loading" });
  // Posição da última busca: só muda quando ela se afasta o bastante.
  const [anchor, setAnchor] = useState<Coordinates | null>(near);
  const fresh = useRef(false);
  const latest = useRef(0);

  useEffect(() => {
    if (shouldRefetch(anchor, near)) setAnchor(near);
  }, [anchor, near]);

  const load = useCallback(async () => {
    const request = ++latest.current;
    const current = () => request === latest.current;
    fresh.current = false;
    setState((s) => (s.status === "ready" ? { status: "ready", points: s.points } : { status: "loading" }));
    // Lista guardada vazia não serve: diria "não há pontos" enquanto a busca ainda está a caminho.
    const saved = cache
      .load()
      .catch(() => null)
      .then((c) => (c && c.points.length > 0 ? c : null));
    void saved.then((c) => {
      // Mostra a lista guardada só enquanto a nova não chega.
      if (c && !fresh.current && current()) setState((s) => (s.status === "ready" ? s : { status: "ready", points: c.points }));
    });
    try {
      const points = await source({ near: anchor });
      if (!current()) return;
      fresh.current = true;
      setState({ status: "ready", points });
      await cache.save(points, now());
    } catch {
      if (!current()) return;
      fresh.current = true;
      const c = await saved;
      setState(c ? { status: "ready", points: c.points, offlineSince: c.savedAt } : { status: "error" });
    }
  }, [source, cache, now, anchor]);

  useEffect(() => {
    void load();
  }, [load]);

  return { state, reload: load };
}

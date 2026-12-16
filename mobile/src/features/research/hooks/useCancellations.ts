import { useCallback, useEffect, useState } from "react";
import { researchRepository } from "../data/researchRepository";
import type { CancellationDecision, SuspiciousCancellation } from "../domain/cancellations";

const REFRESH_MS = 120_000;

/** Atividades suspeitas (só administração); recarrega a cada 2 minutos. */
export function useCancellations(enabled: boolean) {
  const [items, setItems] = useState<SuspiciousCancellation[] | null>(null);
  const [error, setError] = useState(false);
  const reload = useCallback(async () => {
    try {
      setItems(await researchRepository.cancellations());
      setError(false);
    } catch {
      setError(true);
    }
  }, []);
  const review = useCallback(async (id: string, status: CancellationDecision) => {
    await researchRepository.reviewCancellation(id, status);
    await reload();
  }, [reload]);
  useEffect(() => {
    if (!enabled) return;
    void reload();
    const t = setInterval(() => void reload(), REFRESH_MS);
    return () => clearInterval(t);
  }, [enabled, reload]);
  return { items, error, reload, review };
}

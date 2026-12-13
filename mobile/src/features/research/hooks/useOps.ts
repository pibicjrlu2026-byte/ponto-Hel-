import { useCallback, useEffect, useState } from "react";
import { researchRepository } from "../data/researchRepository";
import type { OpsReport, OpsReviewStatus } from "../domain/ops";

/** Registro de operações; recarrega a cada 2 minutos enquanto o painel está aberto. */
export function useOps() {
  const [report, setReport] = useState<OpsReport | null>(null);
  const [error, setError] = useState(false);
  const reload = useCallback(async () => {
    try {
      setReport(await researchRepository.ops());
      setError(false);
    } catch {
      setError(true);
    }
  }, []);
  const review = useCallback(async (eventId: string, status: Exclude<OpsReviewStatus, "open">) => {
    await researchRepository.reviewOpsEvent(eventId, status);
    await reload();
  }, [reload]);
  useEffect(() => {
    void reload();
    const t = setInterval(() => void reload(), 120_000);
    return () => clearInterval(t);
  }, [reload]);
  return { report, error, reload, review };
}

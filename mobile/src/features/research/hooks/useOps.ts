import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useState } from "react";
import { researchRepository } from "../data/researchRepository";
import { latestFailure, unseenFailures, type OpsReport, type OpsReviewStatus } from "../domain/ops";

const REFRESH_MS = 120_000;
const VIEWED_KEY = "ops.viewed.v1";

/**
 * Registro de operações (só administração); recarrega a cada 2 minutos. O aviso
 * some depois de visto e continua sumido ao reabrir o app; só falha nova o traz de volta.
 */
export function useOps(enabled: boolean) {
  const [report, setReport] = useState<OpsReport | null>(null);
  const [error, setError] = useState(false);
  /** undefined: ainda lendo do aparelho, então não mostra o aviso. */
  const [viewedAt, setViewedAt] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    void SecureStore.getItemAsync(VIEWED_KEY).catch(() => null).then(setViewedAt);
  }, []);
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
    if (!enabled) return;
    void reload();
    const t = setInterval(() => void reload(), REFRESH_MS);
    return () => clearInterval(t);
  }, [enabled, reload]);
  const markViewed = useCallback(() => {
    const latest = report ? latestFailure(report.events) : null;
    if (!latest) return;
    setViewedAt(latest);
    void SecureStore.setItemAsync(VIEWED_KEY, latest).catch(() => undefined);
  }, [report]);
  const unseen = report && viewedAt !== undefined ? unseenFailures(report.events, viewedAt, Date.now()) : 0;
  return { report, error, reload, review, unseen, markViewed };
}

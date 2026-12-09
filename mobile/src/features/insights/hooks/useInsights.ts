import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking } from "react-native";
import { currentTerritory } from "@/shared/config/territory";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { apiInsightsRepository, type InsightsRepository } from "../data/insightsRepository";
import { periodFor, type ExportDataset, type ExportFormat, type MetricsReport, type PeriodPreset } from "../domain/insights";

type Open = (url: string) => Promise<unknown>;

/** Indicadores do período e território escolhidos, e os downloads da base. */
export function useInsights(repo: InsightsRepository = apiInsightsRepository, open: Open = (url) => Linking.openURL(url), now: () => number = Date.now) {
  const [preset, setPreset] = useState<PeriodPreset>("30d");
  const [territory, setTerritory] = useState<string | null>(null);
  const [report, setReport] = useState<MetricsReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const clock = useRef(now);
  const period = useMemo(() => periodFor(preset, clock.current(), currentTerritory().timeZone), [preset]);

  const load = useCallback(async () => {
    setReport(null);
    setError(null);
    try {
      setReport(await repo.metrics(period, territory));
    } catch {
      setError("Não foi possível carregar os indicadores.");
    }
  }, [repo, period, territory]);

  useEffect(() => {
    void load();
  }, [load]);

  const download = useGuardedAction(async (dataset: ExportDataset, format: ExportFormat) => {
    setError(null);
    try {
      await open(await repo.exportUrl(dataset, format, period, territory));
    } catch {
      setError("Não foi possível gerar o arquivo agora.");
    }
  });

  return { preset, setPreset, territory, setTerritory, period, report, error, reload: load, download };
}

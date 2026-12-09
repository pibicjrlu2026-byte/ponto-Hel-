import { apiRequest } from "@/shared/api/client";
import { API_URL } from "@/shared/config/env";
import { metricsQuery, type ExportDataset, type ExportFormat, type MetricsReport, type Period } from "../domain/insights";

/** Só a equipe (admins/{uid}); a API confere de novo. */
export interface InsightsRepository {
  metrics(period: Period, territory: string | null): Promise<MetricsReport>;
  /** URL de download de 10 minutos, para abrir no navegador. */
  exportUrl(dataset: ExportDataset, format: ExportFormat, period: Period, territory: string | null): Promise<string>;
}

export const apiInsightsRepository: InsightsRepository = {
  metrics(period, territory) {
    return apiRequest<MetricsReport>(`/api/admin/metrics${metricsQuery(period, territory)}`, { auth: true, timeoutMs: 20_000 });
  },
  async exportUrl(dataset, format, period, territory) {
    const { path } = await apiRequest<{ path: string }>("/api/admin/export/link", {
      method: "POST",
      auth: true,
      body: { dataset, format, territorio: territory, de: period.de, ate: period.ate },
    });
    return `${API_URL}${path}`;
  },
};

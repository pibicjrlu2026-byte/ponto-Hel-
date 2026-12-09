import { apiRequest } from "@/shared/api/client";
import { currentTerritory } from "@/shared/config/territory";

export type UsageEvent = "mapa_aberto" | "rota_iniciada";

const USAGE_TIMEOUT_MS = 5_000;

/**
 * Contagem anônima de uso (issue #116): manda só o nome do evento e o
 * território, sem login, sem localização e sem identificador do aparelho. O
 * servidor soma 1 no contador do dia. Falha é ignorada: nunca atrapalha o uso.
 */
export function trackUsage(event: UsageEvent, request: typeof apiRequest = apiRequest): void {
  void request("/api/usage", { method: "POST", timeoutMs: USAGE_TIMEOUT_MS, body: { evento: event, territorio: currentTerritory().id } }).catch(() => undefined);
}

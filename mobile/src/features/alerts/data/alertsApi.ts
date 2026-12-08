import { apiRequest } from "@/shared/api/client";
import type { Fix } from "../domain/locationBatch";

export type ApiAlertRequest = { key: string; fix: Fix; contacts: boolean; nearestPoint: boolean };
export type ApiAlertResponse = { sent: number; repeated: number; nearestPointId: string | null };

/** A API valida a localização, escolhe o ponto aprovado mais próximo e envia push. */
export const sendAlertViaApi = (body: ApiAlertRequest) => apiRequest<ApiAlertResponse>("/api/alerts", { method: "POST", auth: true, body });

export const sendLocations = (fixes: Fix[]) =>
  apiRequest<{ accepted: number; alerts: number }>("/api/locations", { method: "POST", auth: true, body: { fixes } });

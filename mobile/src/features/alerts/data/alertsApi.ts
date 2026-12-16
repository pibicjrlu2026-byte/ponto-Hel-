import { apiRequest } from "@/shared/api/client";
import type { Fix } from "../domain/locationBatch";

/** destinationPointId: ponto para onde ela está indo no modo GPS (issue #107). */
export type ApiAlertRequest = { key: string; fix: Fix; contacts: boolean; nearestPoint: boolean; destinationPointId?: string };
/** pointId: o ponto avisado. Servidores antigos mandam só nearestPointId. */
export type ApiAlertResponse = { sent: number; repeated: number; pointId?: string | null; nearestPointId: string | null };

/** A API valida a localização, escolhe o ponto (destino do modo GPS ou o mais próximo) e envia push. */
export const sendAlertViaApi = (body: ApiAlertRequest) => apiRequest<ApiAlertResponse>("/api/alerts", { method: "POST", auth: true, body });

export const sendLocations = (fixes: Fix[]) =>
  apiRequest<{ accepted: number; alerts: number }>("/api/locations", { method: "POST", auth: true, body: { fixes } });

/** Ela encerra os alertas do pedido (issue #146): o servidor tira a posição e apaga o trajeto. */
export const cancelAlertsViaApi = (key: string, askReason: boolean) =>
  apiRequest<{ closed: number; reasonAsked?: boolean }>("/api/alerts?action=cancel", { method: "POST", auth: true, body: { key, askReason } });

/** Por que ela cancelou; null quando não quer dizer. */
export const justifyCancellation = (key: string, text: string | null) =>
  apiRequest<{ justified: boolean }>("/api/alerts?action=justify", { method: "POST", auth: true, body: { key, text } });

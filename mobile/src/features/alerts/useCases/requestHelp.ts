import type { Coordinates } from "@/shared/geo/geo";
import type { ApiAlertRequest, ApiAlertResponse } from "../data/alertsApi";
import type { DirectAlert } from "../data/alertsRepository";
import type { PointRole } from "../domain/helpMessages";
import { helpTargets } from "../domain/incomingAlert";
import type { SendResult } from "../domain/types";

/**
 * pointId: o ponto a avisar, visto no app. role: destino do modo GPS (issue #107)
 * ou escolhido na lista vão ao servidor como destino; senão é o mais próximo e o
 * servidor confere qual é.
 */
export type HelpRequest = { uid: string; name: string; coords: Coordinates | null; pointId: string | null; role?: PointRole } & Resend;
/**
 * Reenvio de um pedido que não saiu (issue #75): a MESMA chave, para o servidor
 * e o Firestore não criarem um segundo alerta, e a hora real da posição.
 */
export type Resend = { key?: string; recordedAt?: number };
/**
 * pointId: o ponto que recebeu o alerta, para mostrar o código de segurança dele (issue #106).
 * key: chave do pedido, para ela poder cancelar depois (issue #146).
 */
export type HelpResult = SendResult & { via: "servidor" | "direto"; pointId: string | null; key: string };

export type RequestHelpDeps = {
  newKey: () => string;
  now: () => number;
  sendViaApi: (body: ApiAlertRequest) => Promise<ApiAlertResponse>;
  /** true quando o servidor respondeu que não há ninguém para avisar (404). */
  isNoRecipientsError: (e: unknown) => boolean;
  listContactUids: (uid: string) => Promise<string[]>;
  sendDirect: (alert: DirectAlert) => Promise<SendResult>;
  startTracking: () => Promise<void>;
};

/** A posição enviada no pedido é a da tela do mapa, sem precisão medida. */
const ASSUMED_ACCURACY_M = 50;

/**
 * Pedido de ajuda. O caminho principal é a API; se ela não responder, grava
 * direto no Firestore (as regras continuam valendo): emergência não pode
 * depender de um único serviço.
 */
export function createRequestHelp(deps: RequestHelpDeps) {
  async function viaApi(key: string, coords: Coordinates, req: HelpRequest): Promise<HelpResult | null> {
    try {
      const r = await deps.sendViaApi({
        key,
        fix: { lat: coords.latitude, lng: coords.longitude, accuracy: ASSUMED_ACCURACY_M, recordedAt: req.recordedAt ?? deps.now() },
        contacts: true,
        nearestPoint: true,
        ...(req.role && req.role !== "nearest" && req.pointId ? { destinationPointId: req.pointId } : {}),
      });
      void deps.startTracking();
      return { sent: r.sent + r.repeated, failed: 0, via: "servidor", pointId: r.pointId ?? r.nearestPointId ?? null, key };
    } catch (e) {
      return deps.isNoRecipientsError(e) ? { sent: 0, failed: 0, via: "servidor", pointId: null, key } : null;
    }
  }

  async function direct(key: string, req: HelpRequest): Promise<HelpResult> {
    // Sem a lista de contatos (sem internet) não dá para saber quem avisar: o erro
    // sobe e o pedido fica na fila do aparelho, em vez de virar "ninguém para avisar" (issue #75).
    const contacts = await deps.listContactUids(req.uid);
    const targets = helpTargets(req.pointId, contacts);
    if (targets.length === 0) return { sent: 0, failed: 0, via: "direto", pointId: null, key };
    const r = await deps.sendDirect({ key, fromUid: req.uid, fromName: req.name, targets, coords: req.coords });
    return { ...r, via: "direto", pointId: req.pointId, key };
  }

  return async function requestHelp(req: HelpRequest): Promise<HelpResult> {
    const key = req.key ?? deps.newKey();
    const fromApi = req.coords ? await viaApi(key, req.coords, req) : null;
    return fromApi ?? direct(key, req);
  };
}

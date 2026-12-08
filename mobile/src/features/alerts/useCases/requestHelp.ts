import type { Coordinates } from "@/shared/geo/geo";
import type { ApiAlertRequest, ApiAlertResponse } from "../data/alertsApi";
import type { DirectAlert } from "../data/alertsRepository";
import { helpTargets } from "../domain/incomingAlert";
import type { SendResult } from "../domain/types";

export type HelpRequest = { uid: string; name: string; coords: Coordinates | null; nearestPointId: string | null };
export type HelpResult = SendResult & { via: "servidor" | "direto" };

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
  async function viaApi(key: string, coords: Coordinates): Promise<HelpResult | null> {
    try {
      const r = await deps.sendViaApi({
        key,
        fix: { lat: coords.latitude, lng: coords.longitude, accuracy: ASSUMED_ACCURACY_M, recordedAt: deps.now() },
        contacts: true,
        nearestPoint: true,
      });
      void deps.startTracking();
      return { sent: r.sent + r.repeated, failed: 0, via: "servidor" };
    } catch (e) {
      return deps.isNoRecipientsError(e) ? { sent: 0, failed: 0, via: "servidor" } : null;
    }
  }

  async function direct(key: string, req: HelpRequest): Promise<HelpResult> {
    const contacts = await deps.listContactUids(req.uid).catch(() => []);
    const targets = helpTargets(req.nearestPointId, contacts);
    if (targets.length === 0) return { sent: 0, failed: 0, via: "direto" };
    const r = await deps.sendDirect({ key, fromUid: req.uid, fromName: req.name, targets, coords: req.coords });
    return { ...r, via: "direto" };
  }

  return async function requestHelp(req: HelpRequest): Promise<HelpResult> {
    const key = deps.newKey();
    const fromApi = req.coords ? await viaApi(key, req.coords) : null;
    return fromApi ?? direct(key, req);
  };
}

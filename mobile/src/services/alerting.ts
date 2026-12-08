import * as Crypto from "expo-crypto";
import { api, ApiError } from "@/data/api";
import { sendAlerts, type AlertTarget } from "@/data/alerts";
import { listContacts } from "@/data/contacts";
import type { Coordinates } from "@/domain/geo";
import { startTracking } from "@/services/tracking";

export type HelpResult = { sent: number; failed: number; via: "servidor" | "direto" };

/**
 * Pedido de ajuda. O caminho principal é a API, que valida a localização,
 * escolhe o ponto aprovado mais próximo e envia push. Se a API não responder,
 * grava direto no Firestore (as regras continuam valendo): emergência não
 * pode depender de um único serviço.
 */
export async function requestHelp(params: { uid: string; name: string; coords: Coordinates | null; nearestPointId: string | null }): Promise<HelpResult> {
  const key = Crypto.randomUUID();
  if (params.coords) {
    try {
      const r = await api.alert({
        key,
        fix: { lat: params.coords.latitude, lng: params.coords.longitude, accuracy: 50, recordedAt: Date.now() },
        contacts: true,
        nearestPoint: true,
      });
      startTracking();
      return { sent: r.sent + r.repeated, failed: 0, via: "servidor" };
    } catch (e) {
      // 404: o servidor não achou ponto nem contato. Qualquer outra falha cai no plano B.
      if (e instanceof ApiError && e.status === 404) return { sent: 0, failed: 0, via: "servidor" };
    }
  }
  const contacts = await listContacts(params.uid).catch(() => []);
  const targets: AlertTarget[] = [
    ...(params.nearestPointId ? [{ type: "company" as const, uid: params.nearestPointId }] : []),
    ...contacts.map((c) => ({ type: "contact" as const, uid: c.uid })),
  ];
  if (targets.length === 0) return { sent: 0, failed: 0, via: "direto" };
  let i = 0;
  const r = await sendAlerts({ fromUid: params.uid, fromName: params.name, targets, coords: params.coords, newId: () => `${key}_${targets[i++]?.uid ?? i}` });
  return { ...r, via: "direto" };
}

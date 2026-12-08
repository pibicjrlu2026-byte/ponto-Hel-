import type { PushStyle } from "../devices/ports.js";
import type { RecipientType } from "./alert.js";

const FALLBACK_NAME = "Alguém";

export type AlertNotification = { title: string; body: string; style: PushStyle };

/**
 * Texto curto e sem localização: a notificação aparece na tela bloqueada.
 * O estabelecimento não recebe o nome da vítima e o alerta só vibra (issue #108).
 * O código de segurança fica só no app: ele troca a cada 30 min e o push ficaria velho.
 */
export function notificationFor(fromName: string, toType: RecipientType): AlertNotification {
  if (toType === "company") {
    return { title: "Pedido de ajuda no seu ponto", body: "Uma pessoa pediu ajuda pelo Ponto Helô. Abra o app para acompanhar.", style: "vibracao" };
  }
  const firstName = fromName.trim().split(/\s+/)[0] || FALLBACK_NAME;
  return { title: "Pedido de ajuda", body: `${firstName} pediu ajuda. Abra o Ponto Helô para ver onde ela está.`, style: "som" };
}

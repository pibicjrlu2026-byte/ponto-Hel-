import type { RecipientType } from "./alert.js";

const FALLBACK_NAME = "Alguém";

/** Texto curto e sem localização: a notificação aparece na tela bloqueada. */
export function notificationFor(fromName: string, toType: RecipientType): { title: string; body: string } {
  const firstName = fromName.trim().split(/\s+/)[0] || FALLBACK_NAME;
  return {
    title: toType === "company" ? "Pedido de ajuda no seu ponto" : "Pedido de ajuda",
    body: `${firstName} pediu ajuda. Abra o Ponto Helô para ver onde ela está.`,
  };
}

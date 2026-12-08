/** Raio em que o servidor procura o ponto aprovado mais próximo. */
export const ALERT_RADIUS_KM = 5;

/** Chave de idempotência gerada no app (UUID ou similar). */
export function isValidKey(key: unknown): key is string {
  return typeof key === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(key);
}

/** Um documento por destinatário; o mesmo pedido nunca gera alerta duplicado. */
export const alertId = (key: string, toUid: string) => `${key}_${toUid}`;

/** Texto curto e sem localização: a notificação aparece na tela bloqueada. */
export function notificationFor(fromName: string, toType: "company" | "contact") {
  const first = fromName.trim().split(/\s+/)[0] || "Alguém";
  return {
    title: toType === "company" ? "Pedido de ajuda no seu ponto" : "Pedido de ajuda",
    body: `${first} pediu ajuda. Abra o Ponto Helô para ver onde ela está.`,
  };
}

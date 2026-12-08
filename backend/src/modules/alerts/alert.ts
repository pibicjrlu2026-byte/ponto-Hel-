/** Raio em que o servidor procura o ponto aprovado mais próximo. */
export const ALERT_RADIUS_KM = 5;

const ALERT_KEY_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export type RecipientType = "company" | "contact";
export type Recipient = { toType: RecipientType; toUid: string };

export type NewAlert = Recipient & { id: string; fromUid: string; fromName: string; lat: number; lng: number };

/** Chave de idempotência gerada no app (UUID ou similar). */
export function isValidAlertKey(key: unknown): key is string {
  return typeof key === "string" && ALERT_KEY_PATTERN.test(key);
}

/** Um documento por destinatário; o mesmo pedido nunca gera alerta duplicado. */
export const alertId = (key: string, toUid: string) => `${key}_${toUid}`;

/** Para onde levar a pessoa ao tocar num push, pelo campo data.type que o servidor envia. */
const ROUTES = {
  alert: "/alertas",
  training: "/formacao",
  point_decision: "/estabelecimento",
} as const;

export type NotificationRoute = (typeof ROUTES)[keyof typeof ROUTES];

export function routeForNotification(data: unknown): NotificationRoute | null {
  const type = typeof data === "object" && data !== null ? (data as { type?: unknown }).type : undefined;
  return typeof type === "string" && type in ROUTES ? ROUTES[type as keyof typeof ROUTES] : null;
}

/**
 * Alerta para estabelecimento chega só com vibração, também com o app aberto:
 * um som alto pode chamar a atenção de quem segue a vítima (issue #108).
 */
export function playsSound(data: unknown): boolean {
  const toType = typeof data === "object" && data !== null ? (data as { toType?: unknown }).toType : undefined;
  return toType !== "company";
}

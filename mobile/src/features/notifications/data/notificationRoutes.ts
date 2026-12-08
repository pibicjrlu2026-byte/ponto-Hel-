/** Para onde levar a pessoa ao tocar num push, pelo campo data.type que o servidor envia. */
const ROUTES = {
  alert: "/alertas",
  training: "/formacao",
} as const;

export type NotificationRoute = (typeof ROUTES)[keyof typeof ROUTES];

export function routeForNotification(data: unknown): NotificationRoute | null {
  const type = typeof data === "object" && data !== null ? (data as { type?: unknown }).type : undefined;
  return typeof type === "string" && type in ROUTES ? ROUTES[type as keyof typeof ROUTES] : null;
}

import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { routeForNotification } from "../data/notificationRoutes";

/** Respostas já tratadas: o app volta ao disfarce e remonta este componente a cada desbloqueio. */
const handled = new Set<string>();

/**
 * Abre a tela certa ao tocar numa notificação (por exemplo, a formação quando
 * sai uma nova versão do protocolo). Fica dentro do app já desbloqueado, então
 * com o app fechado a pessoa passa pelo disfarce antes.
 */
export function NotificationRouter() {
  const router = useRouter();

  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const id = response.notification.request.identifier;
      if (handled.has(id)) return;
      handled.add(id);
      const route = routeForNotification(response.notification.request.content.data);
      if (route) router.push(route);
    };
    void Notifications.getLastNotificationResponseAsync().then(open).catch(() => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [router]);

  return null;
}

import type { UserNotifier } from "../devices/notifyUser.js";
import type { NewAlert } from "./alert.js";
import { notificationFor } from "./notification.js";
import type { NotificationLog } from "./ports.js";

/**
 * Envia as notificações dos alertas criados. Roda depois da resposta HTTP
 * (waitUntil), então o pedido de ajuda não espera o FCM. Alerta para um ponto
 * vai para os aparelhos da conta do estabelecimento (quem atende usa essa conta, issue #182).
 */
export class DispatchNotifications {
  constructor(
    private readonly notifier: UserNotifier,
    private readonly log: NotificationLog,
  ) {}

  async execute(alerts: NewAlert[]): Promise<void> {
    for (const alert of alerts) {
      const message = { ...notificationFor(alert.toType), data: { alertId: alert.id, type: "alert", toType: alert.toType } };
      const delivery = await this.notifier.execute(alert.toUid, message);
      await this.log.record({ alertId: alert.id, toUid: alert.toUid, ...delivery });
    }
  }
}

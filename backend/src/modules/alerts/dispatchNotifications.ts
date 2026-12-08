import type { UserNotifier } from "../devices/notifyUser.js";
import type { StaffDirectory } from "../team/ports.js";
import type { NewAlert } from "./alert.js";
import { notificationFor } from "./notification.js";
import type { NotificationLog } from "./ports.js";

/**
 * Envia as notificações dos alertas criados. Roda depois da resposta HTTP
 * (waitUntil), então o pedido de ajuda não espera o FCM. Alerta para um ponto
 * também vai para os celulares da equipe dele (issue #111).
 */
export class DispatchNotifications {
  constructor(
    private readonly notifier: UserNotifier,
    private readonly log: NotificationLog,
    private readonly staff: StaffDirectory,
  ) {}

  async execute(alerts: NewAlert[]): Promise<void> {
    for (const alert of alerts) {
      const message = { ...notificationFor(alert.fromName, alert.toType), data: { alertId: alert.id, type: "alert", toType: alert.toType } };
      const team = alert.toType === "company" ? await this.staff.staffOf(alert.toUid) : [];
      for (const uid of [alert.toUid, ...team]) {
        const delivery = await this.notifier.execute(uid, message);
        await this.log.record({ alertId: alert.id, toUid: uid, ...delivery });
      }
    }
  }
}

import type { SenderAlerts } from "./ports.js";

export type CancelAlertsResult = { closed: number };

/**
 * "Cancelar alerta / estou bem" (issue #146): ela encerra os próprios alertas
 * abertos. Com a chave, só os daquele pedido; sem ela, todos os abertos. Daí em
 * diante o servidor não anexa mais trajeto e ninguém vê onde ela está.
 */
export class CancelAlerts {
  constructor(private readonly alerts: SenderAlerts) {}

  async execute(uid: string, key: string | null): Promise<CancelAlertsResult> {
    const open = await this.alerts.openAlertIdsFrom(uid, 0);
    const ids = key ? open.filter((id) => id.startsWith(`${key}_`)) : open;
    for (const id of ids) await this.alerts.closeBySender(id);
    return { closed: ids.length };
  }
}

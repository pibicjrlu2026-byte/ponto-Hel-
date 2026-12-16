import type { Clock } from "../../shared/clock.js";
import { CANCELLATION_RETENTION_MS, type CancellationStore } from "./cancellation.js";
import type { SenderAlerts } from "./ports.js";

/** reasonAsked: o cancelamento foi registrado e espera a justificativa dela. */
export type CancelAlertsResult = { closed: number; reasonAsked: boolean };

/**
 * Ela encerra os próprios alertas abertos (issue #146). Com a chave, só os
 * daquele pedido; sem ela, todos os abertos. Daí em diante o servidor não anexa
 * mais trajeto e ninguém vê onde ela está.
 *
 * `askReason`: é um cancelamento ("Cancelar alerta"), não "Estou em segurança", e
 * o app já avisou o que acontece sem justificativa. Só então o lugar é guardado.
 */
export class CancelAlerts {
  constructor(
    private readonly alerts: SenderAlerts,
    private readonly cancellations: CancellationStore,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string, key: string | null, askReason = false): Promise<CancelAlertsResult> {
    const open = await this.alerts.openAlertIdsFrom(uid, 0);
    const ids = key ? open.filter((id) => id.startsWith(`${key}_`)) : open;
    const asks = askReason && key !== null;
    // Antes de encerrar: encerrar apaga a posição e o trajeto.
    if (asks && ids.length) {
      const now = this.clock.now();
      const origin = await this.cancellations.originOf(ids);
      await this.cancellations.createIfAbsent({ id: key, fromUid: uid, ...origin, cancelledAt: now, address: null, justification: null, declined: false, review: "open" }, now + CANCELLATION_RETENTION_MS);
    }
    for (const id of ids) await this.alerts.closeBySender(id, asks);
    // Repetido depois de uma queda: os alertas já fecharam, mas a pergunta continua valendo.
    const registered = asks ? await this.cancellations.get(key) : null;
    return { closed: ids.length, reasonAsked: registered?.fromUid === uid && registered.justification === null };
  }
}

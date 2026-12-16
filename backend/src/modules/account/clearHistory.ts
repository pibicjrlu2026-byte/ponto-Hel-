import { anonymizeAlert } from "../retention/retention.js";
import type { PersonalDataStore } from "./ports.js";

export type ClearHistoryResult = { alertsAnonymized: number };

/**
 * "Limpar meu histórico" (issue #147): os alertas que ela enviou viram, na
 * hora, o mesmo resumo sem dados pessoais que a retenção gera depois de 12
 * meses (sem nome, uid, posição, trajeto nem relato). A última localização
 * guardada para conferir o GPS também some.
 */
export class ClearHistory {
  constructor(private readonly store: PersonalDataStore) {}

  async execute(uid: string): Promise<ClearHistoryResult> {
    const alerts = await this.store.sentAlerts(uid);
    for (const alert of alerts) await this.store.anonymizeAlert(alert.id, anonymizeAlert(alert));
    await this.store.deleteLastLocation(uid);
    await this.store.releaseCancellations(uid);
    return { alertsAnonymized: alerts.length };
  }
}

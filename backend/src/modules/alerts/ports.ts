import type { Fix } from "../locations/fix.js";
import type { NewAlert } from "./alert.js";
import type { SentAlertRecord } from "./history.js";

export interface AlertRepository {
  /** Cria se não existir; devolve false se o ID já existia (pedido repetido). */
  createIfAbsent(alert: NewAlert): Promise<boolean>;
}

/** Trajeto da pessoa anexado aos alertas que ela abriu. */
export interface AlertTrail {
  openAlertIdsFrom(uid: string, sinceMs: number): Promise<string[]>;
  appendLocations(alertId: string, fixes: Fix[]): Promise<void>;
}

/** Alertas do lado de quem pediu ajuda (issue #146). */
export interface SenderAlerts {
  /** IDs dos alertas não encerrados da pessoa, criados a partir de sinceMs. */
  openAlertIdsFrom(uid: string, sinceMs: number): Promise<string[]>;
  /** Encerra pela remetente: tira a posição do alerta e apaga o trajeto. `cancelled`: ela desistiu do pedido, então não há atendimento para avaliar. */
  closeBySender(alertId: string, cancelled: boolean): Promise<void>;
}

/** Histórico de quem pediu ajuda (issue #185), com a avaliação do atendimento. */
export interface SentAlertHistory {
  /** Alertas enviados pela pessoa e ainda não anonimizados. */
  sentAlerts(uid: string): Promise<SentAlertRecord[]>;
}

export type DeliveryRecord = { alertId: string; toUid: string; sent: number; failed: number; invalidated: number };

export interface NotificationLog {
  record(entry: DeliveryRecord): Promise<void>;
}

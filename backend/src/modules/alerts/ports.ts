import type { Fix } from "../locations/fix.js";
import type { NewAlert } from "./alert.js";

export interface AlertRepository {
  /** Cria se não existir; devolve false se o ID já existia (pedido repetido). */
  createIfAbsent(alert: NewAlert): Promise<boolean>;
}

/** Trajeto da pessoa anexado aos alertas que ela abriu. */
export interface AlertTrail {
  openAlertIdsFrom(uid: string, sinceMs: number): Promise<string[]>;
  appendLocations(alertId: string, fixes: Fix[]): Promise<void>;
}

export type DeliveryRecord = { alertId: string; toUid: string; sent: number; failed: number; invalidated: number };

export interface NotificationLog {
  record(entry: DeliveryRecord): Promise<void>;
}

import type { ProtocolVersionInfo } from "../training/status.js";
import type { AlertRecord, PointRecord, ReviewRecord, ShopRecord, TrainingResultRecord, UsabilityRecord, UsageRecord } from "./records.js";

/** Leitura (só servidor) do que entra na exportação e nos indicadores. */
export interface InsightsSource {
  points(): Promise<PointRecord[]>;
  mappedShops(): Promise<ShopRecord[]>;
  alerts(): Promise<AlertRecord[]>;
  reviews(): Promise<ReviewRecord[]>;
  trainingResults(): Promise<TrainingResultRecord[]>;
  usability(): Promise<UsabilityRecord[]>;
  usage(): Promise<UsageRecord[]>;
  currentProtocol(): Promise<ProtocolVersionInfo | null>;
}

export type UsageEvent = "mapOpens" | "routesStarted";

/** Contadores diários anônimos de uso (sem uid, IP nem aparelho). */
export interface UsageCounter {
  increment(day: string, territory: string, event: UsageEvent): Promise<void>;
}

import type { DecisionRecord, PointStatus } from "./decision.js";

export interface AccreditationRepository {
  /** Status atual do ponto; null se não existe. */
  statusOf(pointId: string): Promise<PointStatus | null>;
  /** Muda o status e grava o registro da decisão juntos. */
  saveDecision(record: DecisionRecord): Promise<void>;
}

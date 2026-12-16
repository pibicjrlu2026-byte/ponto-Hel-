import type { DecisionRecord, PointStatus } from "./decision.js";
import type { PointData } from "./pointEdit.js";

export interface AccreditationRepository {
  /** Status atual do ponto; null se não existe. */
  statusOf(pointId: string): Promise<PointStatus | null>;
  /** Muda o status e grava o registro da decisão juntos. */
  saveDecision(record: DecisionRecord): Promise<void>;
  /** bloqueado -> pending, a pedido do próprio ponto; false se ele já não estava bloqueado. */
  resubmit(pointId: string, at: number): Promise<boolean>;
}

/** created/updated: gravado · resubmitted: bloqueado voltou para a análise · review: aprovado, espera a revisão · unchanged: igual ao do mapa. */
/** Endereço escrito → posição no mapa; null se não achou. */
export type AddressLocator = { execute(raw: unknown): Promise<{ lat: number; lng: number } | null> };

export type SaveOutcome = "created" | "updated" | "resubmitted" | "review" | "unchanged";
export type EditDecision = {
  pointId: string;
  approved: boolean;
  /** Hora do pedido que a equipe viu: se o ponto mudou o pedido depois, a decisão não vale. */
  requestedAt: number;
  reason: string | null;
  adminUid: string;
  adminName: string | null;
  at: number;
};
export interface PointEditRepository {
  /** null se a conta não é de ponto de acolhimento. */
  saveOwn(uid: string, data: PointData, at: number, territory: string): Promise<SaveOutcome | null>;
  decideEdit(decision: EditDecision): Promise<"done" | "point_not_found" | "edit_changed">;
}

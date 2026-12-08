import type { TrainingEvent, TrainingEventType } from "./events.js";
import type { Protocol } from "./protocol.js";
import type { PointTraining } from "./status.js";

export interface ProtocolRepository {
  /** Protocolo atual com o gabarito; null antes da primeira publicação. */
  current(): Promise<Protocol | null>;
  /** Torna a versão atual, guarda o gabarito à parte e arquiva a versão. */
  publish(protocol: Protocol): Promise<void>;
}

export type PartnerPoint = { uid: string; training: PointTraining | null };

/** Campo training dos pontos (points/{uid}); só o servidor escreve. */
export interface PartnerTrainingRepository {
  /** null se a pessoa não tem ponto cadastrado. */
  find(uid: string): Promise<PartnerPoint | null>;
  saveCompletion(uid: string, training: PointTraining): Promise<void>;
  listCompletedBefore(version: number): Promise<PartnerPoint[]>;
  setDueAt(uid: string, dueAt: number): Promise<void>;
}

export interface TrainingEventLog {
  append(uid: string, event: TrainingEvent): Promise<void>;
  has(uid: string, type: TrainingEventType, version: number): Promise<boolean>;
}

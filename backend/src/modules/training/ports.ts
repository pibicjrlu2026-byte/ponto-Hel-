import type { TrainingEvent, TrainingEventType } from "./events.js";
import type { Protocol } from "./protocol.js";
import type { PersonTraining, PointTraining } from "./status.js";

export interface ProtocolRepository {
  /** Protocolo atual com o gabarito; null antes da primeira publicação. */
  current(): Promise<Protocol | null>;
  /** Torna a versão atual, guarda o gabarito à parte e arquiva a versão. */
  publish(protocol: Protocol): Promise<void>;
}

export type PartnerPoint = { uid: string; training: PointTraining | null };

/** Quem faz a formação: a conta do ponto (quem atende usa essa conta, issue #182). */
export type Trainee = { personUid: string; role: "owner"; point: PartnerPoint; personal: PersonTraining | null };

/** Formação dos pontos (points/{uid}.training) e das pessoas (points/{uid}/trainees); só o servidor escreve. */
export interface PartnerTrainingRepository {
  /** Ponto de quem pede (a conta dona dele); null se a pessoa não tem ponto. */
  findTrainee(uid: string): Promise<Trainee | null>;
  find(pointUid: string): Promise<PartnerPoint | null>;
  /** Grava a conclusão da pessoa e atualiza o selo do ponto. */
  saveCompletion(pointUid: string, personUid: string, training: PointTraining): Promise<void>;
  listCompletedBefore(version: number): Promise<PartnerPoint[]>;
  setDueAt(uid: string, dueAt: number): Promise<void>;
}

export interface TrainingEventLog {
  append(uid: string, event: TrainingEvent): Promise<void>;
  has(uid: string, type: TrainingEventType, version: number): Promise<boolean>;
}

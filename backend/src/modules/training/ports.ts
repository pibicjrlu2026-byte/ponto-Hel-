import type { Completion } from "./completions.js";
import type { TrainingEvent, TrainingEventType } from "./events.js";
import type { Protocol, PublicProtocol } from "./protocol.js";
import type { PointTraining } from "./status.js";

export interface ProtocolRepository {
  /** Protocolo publicado, com o gabarito (o principal, se não vier id); null se não está no ar. */
  current(id?: string): Promise<Protocol | null>;
  /** Todos os que estão no ar, sem gabarito; o principal vem primeiro. */
  published(): Promise<PublicProtocol[]>;
  /** Versão da última publicação, mesmo fora do ar; 0 se nunca foi publicado. */
  lastVersion(id: string): Promise<number>;
  /** Publica e arquiva a versão. false se outra publicação já usou este número. */
  publish(protocol: Protocol): Promise<boolean>;
  retire(id: string): Promise<void>;
}

/** exists: já há cadastro em points/{uid}; antes disso a formação fica guardada na conta. */
export type PartnerPoint = { uid: string; exists: boolean; training: PointTraining | null };

/** Quem faz a formação: a conta do ponto (quem atende usa essa conta, issue #182). */
export type Trainee = { personUid: string; role: "owner"; point: PartnerPoint; completions: Completion[] };

/** Formação dos pontos: selo em points/{uid}.training e histórico em points/{uid}/trainings; só o servidor escreve. */
export interface PartnerTrainingRepository {
  /** Ponto de quem pede (a conta dona dele); null se a pessoa não tem ponto. */
  findTrainee(uid: string): Promise<Trainee | null>;
  /** Guarda a conclusão no histórico e o selo no ponto. false se esta versão já estava concluída. */
  saveCompletion(uid: string, completion: Completion, seal: PointTraining | null): Promise<boolean>;
  /** Pontos que têm selo (em dia, no prazo ou vencido). */
  listSealed(): Promise<PartnerPoint[]>;
  saveSeal(uid: string, seal: PointTraining): Promise<void>;
  /** Começa o prazo de todos de uma vez. */
  startGrace(uids: readonly string[], dueAt: number): Promise<void>;
}

export interface TrainingEventLog {
  append(uid: string, event: TrainingEvent): Promise<void>;
  has(uid: string, type: TrainingEventType, version: number): Promise<boolean>;
}

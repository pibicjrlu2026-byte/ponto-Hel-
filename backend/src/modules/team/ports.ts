/** Funcionário de um ponto, em staff/{uid} (criado pelo app ao aceitar o convite). */
export type StaffMember = { uid: string; pointUid: string; name: string };

/** Quem trabalha em cada ponto. */
export interface StaffDirectory {
  /** uids da equipe atual do ponto (sem a dona). */
  staffOf(pointUid: string): Promise<string[]>;
}

export interface TeamRepository extends StaffDirectory {
  member(uid: string): Promise<StaffMember | null>;
  remove(uid: string): Promise<void>;
}

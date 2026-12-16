import type { AlertRecord, AnonymizedAlert } from "../retention/retention.js";

export type Role = "user" | "company";
export type Profile = { uid: string; name: string; role: Role };

export interface ProfileRepository {
  get(uid: string): Promise<Profile | null>;
  /** uids dos contatos de confiança que aceitaram o convite. */
  contactsOf(uid: string): Promise<string[]>;
}

/** Equipe do projeto: quem tem documento em admins/{uid}. */
export interface AdminDirectory {
  isAdmin(uid: string): Promise<boolean>;
}

/** Dados pessoais de uma conta, para limpar o histórico e excluir a conta (issue #147). */
export interface PersonalDataStore {
  /** Alertas que a pessoa enviou e ainda não foram anonimizados. */
  sentAlerts(uid: string): Promise<AlertRecord[]>;
  /** Apaga o trajeto e troca o alerta pelo resumo sem dados pessoais. */
  anonymizeAlert(alertId: string, summary: AnonymizedAlert): Promise<void>;
  deleteLastLocation(uid: string): Promise<void>;
  /**
   * Cancelamentos de alerta: apaga os justificados e tira a pessoa dos que não
   * foram. O lugar destes fica: quem força o cancelamento também pode limpar o histórico.
   */
  releaseCancellations(uid: string): Promise<void>;
  /** Contatos de confiança (users/{uid}/contacts). Devolve quantos apagou. */
  deleteContacts(uid: string): Promise<number>;
  /** Convites de contato criados pela pessoa. */
  deleteInvitesFrom(uid: string): Promise<number>;
  /** Aparelhos (token de push). */
  deleteDevices(uid: string): Promise<number>;
  /** Perfil e o que fica guardado junto dele (pedido de pesquisadora). */
  deleteProfile(uid: string): Promise<void>;
}

/** Login no Firebase Auth. */
export interface AuthAccounts {
  deleteUser(uid: string): Promise<void>;
}

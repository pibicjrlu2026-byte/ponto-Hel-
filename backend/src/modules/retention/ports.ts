import type { AlertRecord, AnonymizedAlert } from "./retention.js";

/** Acesso ao banco para a rotina de retenção (só servidor, conta de serviço). */
export interface RetentionStore {
  /** Alertas ainda não anonimizados criados antes do corte. */
  alertsCreatedBefore(cutoffMs: number, limit: number): Promise<AlertRecord[]>;
  /** Apaga o trajeto (alerts/{id}/locations) e troca o documento pelo resumo. Devolve quantas leituras apagou. */
  replaceWithSummary(alertId: string, summary: AnonymizedAlert): Promise<number>;
  /** uids cuja última localização não muda desde antes do corte. */
  lastLocationsUpdatedBefore(cutoffMs: number, limit: number): Promise<string[]>;
  deleteLastLocation(uid: string): Promise<void>;
  /** Registros de envio de push (notifications) criados antes do corte. */
  notificationsCreatedBefore(cutoffMs: number, limit: number): Promise<string[]>;
  deleteNotifications(ids: string[]): Promise<void>;
  /** Convites de contato (invites, com o nome de quem convidou) já vencidos. */
  invitesExpiredBefore(cutoffMs: number, limit: number): Promise<string[]>;
  deleteInvites(codes: string[]): Promise<void>;
  /** Códigos individuais de pesquisadora já vencidos, tenham sido usados ou não. */
  researcherCodesExpiredBefore(cutoffMs: number, limit: number): Promise<string[]>;
  deleteResearcherCodes(ids: string[]): Promise<void>;
  /** Convites de administração, válidos por 24 horas, vencidos. */
  adminInvitesExpiredBefore(cutoffMs: number, limit: number): Promise<string[]>;
  deleteAdminInvites(ids: string[]): Promise<void>;
  /** Cancelamentos de alerta (justificativa ou lugar) com mais de 12 meses. */
  cancellationsExpiredBefore(cutoffMs: number, limit: number): Promise<string[]>;
  deleteCancellations(ids: string[]): Promise<void>;
  /** Cadastros de ponto começados e parados há mais de 90 dias. */
  pointDraftsExpiredBefore(cutoffMs: number, limit: number): Promise<string[]>;
  deletePointDrafts(ids: string[]): Promise<void>;
}

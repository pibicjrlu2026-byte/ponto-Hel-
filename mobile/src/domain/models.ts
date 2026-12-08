/**
 * Modelos do banco (Cloud Firestore). Espelham as regras em
 * firebase/firestore.rules e a página "Banco de Dados" da wiki.
 */

/** Versão do termo de consentimento aceito no cadastro (LGPD, issue #77). */
export const CONSENT_VERSION = "2026-12";

/** Tipos de desfecho de um atendimento (antiga tabela attendance_outcomes). */
export const OUTCOME_TYPES = {
  acolhida: "Acolhida no local",
  policia: "Encaminhada à polícia",
  saude: "Encaminhada à saúde",
  familia: "Família ou contato avisado",
  sem_contato: "Não foi possível falar com ela",
  outro: "Outro",
} as const;

export type OutcomeType = keyof typeof OUTCOME_TYPES;
export type Role = "user" | "company";
export type PointStatus = "pending" | "liberado" | "bloqueado";
export type AlertStatus = "open" | "acknowledged" | "closed";

/** users/{uid} */
export type UserDoc = { name: string; role: Role; consentVersion: string; consentAt: Date; createdAt: Date };
/** users/{uid}/contacts/{contactUid} */
export type ContactDoc = { contactName: string; inviteCode: string; createdAt: Date };
/** invites/{code} */
export type InviteDoc = { fromUid: string; fromName: string; createdAt: Date; expiresAt: Date };
/** points/{uid} — público quando status == "liberado" */
export type PointDoc = {
  name: string;
  activity?: string;
  address?: string;
  phone?: string;
  hours?: string;
  lat: number;
  lng: number;
  status: PointStatus;
  createdAt: Date;
};
/** points/{pointUid}/reviews/{authorUid} — visível só para quem avaliou, o ponto e admins */
export type ReviewDoc = { rating: 1 | 2 | 3 | 4 | 5; comment?: string; createdAt: Date };
/** companies/{uid} — privado */
export type CompanyDoc = { cnpj: string };
/** admins/{uid} — gerenciado só pelo console */
export type AdminDoc = { since: Date };
/** alerts/{alertId} — o ID é a chave de idempotência */
export type AlertDoc = {
  fromUid: string;
  fromName: string;
  toType: "company" | "contact";
  toUid: string;
  lat?: number;
  lng?: number;
  status: AlertStatus;
  outcomeType?: OutcomeType;
  outcome?: string;
  closedAt?: Date;
  createdAt: Date;
};

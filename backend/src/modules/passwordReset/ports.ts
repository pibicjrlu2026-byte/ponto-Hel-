import type { EmailMessage } from "./recovery.js";

/** Login no Firebase Auth, visto pelo servidor (Admin SDK). */
export interface LoginAccounts {
  /** uid da conta com esse login interno, ou null se não existe. */
  uidForLogin(loginId: string): Promise<string | null>;
  setPassword(uid: string, password: string): Promise<void>;
  /** Encerra as sessões abertas em outros aparelhos. */
  revokeSessions(uid: string): Promise<void>;
}

export type StoredResetToken = { secretHash: string; expiresAtMs: number };

/**
 * E-mail de recuperação e pedido de redefinição, guardados em
 * users/{uid}/private/* (as regras negam qualquer leitura pelo app; a exclusão
 * de conta apaga essa subcoleção inteira).
 */
export interface RecoveryStore {
  recoveryEmail(uid: string): Promise<string | null>;
  setRecoveryEmail(uid: string, email: string): Promise<void>;
  removeRecoveryEmail(uid: string): Promise<void>;
  /** Guarda o pedido e substitui o anterior: só o link mais recente vale. */
  saveResetToken(uid: string, token: StoredResetToken): Promise<void>;
  /** Numa transação, apaga o pedido se `accept` aceitar: o mesmo link não funciona duas vezes. Link errado não apaga o válido. */
  takeResetToken(uid: string, accept: (token: StoredResetToken) => boolean): Promise<boolean>;
}

export interface EmailSender {
  /** false quando o envio não está configurado (sem SMTP_URL). */
  readonly configured: boolean;
  send(message: EmailMessage): Promise<void>;
}

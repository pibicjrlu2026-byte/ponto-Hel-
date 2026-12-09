import type { ConfirmDecision, PendingVerification } from "./verificationCode.js";

/**
 * Confirmação do e-mail do estabelecimento (issue #181). Tudo em
 * users/{uid}/private/* e no campo users/{uid}.emailVerifiedAt, que só o
 * servidor grava (as regras do Firestore recusam o campo vindo do app).
 */
export interface EmailVerificationStore {
  pending(uid: string): Promise<PendingVerification | null>;
  /** Se a conta já confirmou um e-mail e qual é o e-mail de recuperação atual. */
  verification(uid: string): Promise<{ verified: boolean; email: string | null }>;
  /** Guarda o pedido e substitui o anterior: só o código mais recente vale. */
  savePending(uid: string, pending: PendingVerification): Promise<void>;
  deletePending(uid: string): Promise<void>;
  /**
   * Numa transação: lê o pedido, aplica a decisão e devolve. "verified" apaga o
   * pedido, grava o e-mail de recuperação confirmado e marca a conta;
   * "wrong_code" soma uma tentativa; vencido ou sem tentativas apaga o pedido.
   */
  resolvePending(uid: string, decide: (pending: PendingVerification | null) => ConfirmDecision): Promise<ConfirmDecision>;
}

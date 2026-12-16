/** E-mail de recuperação em Minha conta (issue #154). Textos e regras sem tela. */

import { sendErrorMessage } from "@/features/auth/domain/emailVerification";

export const RECOVERY_EXPLAIN =
  "Opcional. Se você esquecer a senha, enviamos para este e-mail um link para criar outra. " +
  "Use um e-mail que só você acessa. A mensagem chega com o assunto “Redefinição de senha”, sem citar o app.";

/**
 * Estabelecimento (issue #181): o e-mail é obrigatório e confirmado. Para trocar,
 * o código vai para o e-mail novo, e o atual continua valendo até ela confirmar.
 */
export const COMPANY_RECOVERY_EXPLAIN =
  "E-mail do ponto de acolhimento, usado para criar outra senha se você esquecer a atual. " +
  "Para trocar, enviamos um código de 6 números para o e-mail novo; o atual continua valendo até você confirmar.";

export function recoveryStatusText(masked: string | null): string {
  return masked ? `E-mail de recuperação: ${masked}` : "Nenhum e-mail de recuperação cadastrado.";
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
const MAX_EMAIL = 254;

export function recoveryFormProblem(mode: "set" | "remove", email: string, password: string): string | null {
  if (mode === "set") {
    const value = email.trim();
    if (!value || value.length > MAX_EMAIL || !EMAIL_PATTERN.test(value)) return "Confira o e-mail.";
  }
  if (!password) return "Digite sua senha atual.";
  return null;
}

const WRONG_PASSWORD = new Set(["auth/wrong-password", "auth/invalid-credential", "auth/invalid-login-credentials"]);

/** Troca do e-mail do estabelecimento: erro da senha (Firebase) ou do envio do código (API). */
export function companySendError(e: unknown): string {
  const code = typeof e === "object" && e !== null ? (e as { code?: unknown }).code : undefined;
  return typeof code === "string" ? recoveryActionError(e) : sendErrorMessage(e);
}

export function recoveryActionError(e: unknown): string {
  const obj = typeof e === "object" && e !== null ? (e as { code?: unknown; status?: unknown }) : {};
  if (typeof obj.code === "string" && WRONG_PASSWORD.has(obj.code)) return "Senha incorreta.";
  if (obj.code === "auth/too-many-requests" || obj.status === 429) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  if (obj.code === "auth/network-request-failed" || obj.status === 0) return "Sem conexão com a internet. Tente de novo.";
  if (obj.status === 422) return "Confira o e-mail.";
  if (obj.status === 401) return "Digite sua senha de novo para continuar.";
  return "Não foi possível salvar agora. Tente de novo em instantes.";
}

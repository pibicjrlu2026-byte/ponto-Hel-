/** E-mail de recuperação em Minha conta (issue #154). Textos e regras sem tela. */

export const RECOVERY_EXPLAIN =
  "Opcional. Se você esquecer a senha, enviamos para este e-mail um link para criar outra. " +
  "Use um e-mail que só você acessa. A mensagem chega com o assunto “Redefinição de senha”, sem citar o app.";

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

export function recoveryActionError(e: unknown): string {
  const obj = typeof e === "object" && e !== null ? (e as { code?: unknown; status?: unknown }) : {};
  if (typeof obj.code === "string" && WRONG_PASSWORD.has(obj.code)) return "Senha incorreta.";
  if (obj.code === "auth/too-many-requests" || obj.status === 429) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  if (obj.code === "auth/network-request-failed" || obj.status === 0) return "Sem conexão com a internet. Tente de novo.";
  if (obj.status === 422) return "Confira o e-mail.";
  if (obj.status === 401) return "Digite sua senha de novo para continuar.";
  return "Não foi possível salvar agora. Tente de novo em instantes.";
}

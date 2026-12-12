import type { Profile } from "./types";

/** Situação da confirmação, como a API devolve (e-mail sempre mascarado). */
export type VerificationStatus = { verified: boolean; email: string | null; resendInS: number };
export type CodeSent = { email: string; expiresInS: number; resendInS: number };

/** Confirmação do e-mail do estabelecimento por código (issue #181). A implementação fala com a API. */
export interface EmailVerifier {
  status(): Promise<VerificationStatus>;
  send(email: string): Promise<CodeSent>;
  confirm(code: string): Promise<void>;
}

export const RESEND_COOLDOWN_S = 60;
export const CODE_NOT_SENT = "Não deu para enviar o código agora. Tente mais tarde.";

/**
 * TEMPORÁRIO (testes de usabilidade, dez/2026): o cadastro do ponto não exige
 * e-mail confirmado enquanto o envio de e-mail (SMTP) não está configurado.
 * Para voltar a exigir: true aqui, companyVerified() nas regras e
 * EMAIL_VERIFICATION_REQUIRED em backend/src/modules/fieldwork/stage.ts.
 */
export const EMAIL_VERIFICATION_REQUIRED = false;

/**
 * Estabelecimento sem e-mail confirmado vê "Confirme seu e-mail" antes de tudo.
 * Perfil guardado por versão antiga (sem o campo) espera a leitura do servidor.
 */
export function needsEmailVerification(profile: Profile | null, loading: boolean, required = EMAIL_VERIFICATION_REQUIRED): boolean {
  if (!required) return false;
  if (profile?.role !== "company" || profile.emailVerified === true) return false;
  return profile.emailVerified === false || !loading;
}

export function codeProblem(code: string): string | null {
  return /^\d{6}$/.test(code.replace(/\s/g, "")) ? null : "Digite os 6 números do código.";
}

const statusOf = (e: unknown) => (typeof e === "object" && e !== null && "status" in e ? (e as { status: unknown }).status : undefined);

export function sendErrorMessage(e: unknown): string {
  const s = statusOf(e);
  if (s === 0) return "Sem conexão com a internet. Tente de novo.";
  if (s === 422) return "Confira o e-mail.";
  if (s === 429) return "Aguarde um pouco para pedir outro código.";
  if (s === 401) return "Por segurança, saia e entre de novo para trocar o e-mail.";
  return CODE_NOT_SENT;
}

export function confirmErrorMessage(e: unknown): string {
  const s = statusOf(e);
  if (s === 0) return "Sem conexão com a internet. Tente de novo.";
  if (s === 422) return "Código incorreto. Confira e tente de novo.";
  if (s === 410) return "Código vencido. Peça um novo.";
  if (s === 429) return "Muitas tentativas. Peça um novo código.";
  return "Não deu para confirmar agora. Tente de novo.";
}

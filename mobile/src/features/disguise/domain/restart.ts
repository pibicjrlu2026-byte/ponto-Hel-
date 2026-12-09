import { isValidCpf } from "@/features/auth/domain/cpf";
import { authErrorMessage } from "@/features/auth/domain/authErrors";

/** Primeiro problema do formulário de recomeçar, ou null se dá para enviar. */
export function restartProblem(cpf: string, password: string): string | null {
  if (!isValidCpf(cpf)) return "CPF inválido. Confira os números.";
  if (!password) return "Digite sua senha.";
  return null;
}

export const NO_ACCOUNT_MESSAGE =
  "Não há conta conectada neste celular. Para recomeçar, apague os dados do app nas configurações do Android.";

/** Mensagem do erro ao recomeçar; sem conta no aparelho, explica o único caminho. */
export const restartErrorMessage = (e: unknown, noAccount: boolean): string => (noAccount ? NO_ACCOUNT_MESSAGE : authErrorMessage(e));

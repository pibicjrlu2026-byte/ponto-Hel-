import { hasValidName } from "@/shared/validation/text";
import { isValidCpf } from "./cpf";
import { passwordProblem } from "./password";
import type { Role } from "./types";

export type AuthMode = "login" | "signup";
export type CredentialsForm = { mode: AuthMode; role: Role; name: string; cpf: string; password: string; consent: boolean };

export const emptyCredentials: CredentialsForm = { mode: "login", role: "user", name: "", cpf: "", password: "", consent: false };

/** Primeiro problema do formulário de entrar/criar conta, ou null se dá para enviar. */
export function credentialsProblem(form: CredentialsForm): string | null {
  if (!isValidCpf(form.cpf)) return "CPF inválido. Confira os números.";
  if (form.mode === "login") return null;
  if (!hasValidName(form.name)) return "Informe seu nome.";
  const weak = passwordProblem(form.password);
  if (weak) return weak;
  if (!form.consent) return "Para criar a conta, confirme que leu e concorda com o uso dos dados.";
  return null;
}

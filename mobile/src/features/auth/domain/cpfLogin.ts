import { onlyDigits } from "@/shared/validation/text";
import { isValidCpf } from "./cpf";

/** Domínio reservado (RFC 2606): nenhum e-mail é enviado para ele. */
export const LOGIN_DOMAIN = "cpf.pontohelo.invalid";
const LOGIN_SALT = "ponto-helo:cpf:v1";
const LOGIN_HASH_LENGTH = 40;

export type Sha256Hex = (text: string) => Promise<string>;

/**
 * O Firebase Auth exige um identificador em formato de e-mail. Usamos um
 * resumo SHA-256 do CPF, então o CPF nunca é gravado em texto puro e cada
 * CPF só pode ter uma conta.
 */
export async function loginIdFromCpf(cpf: string, sha256Hex: Sha256Hex): Promise<string> {
  const digits = onlyDigits(cpf);
  if (!isValidCpf(digits)) throw new Error("CPF inválido");
  const hash = await sha256Hex(`${LOGIN_SALT}:${digits}`);
  return `${hash.slice(0, LOGIN_HASH_LENGTH)}@${LOGIN_DOMAIN}`;
}

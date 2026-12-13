import { CNPJ_MASK_LENGTH, isValidCnpj, maskCnpj } from "@/shared/format/cnpj";
import { CPF_MASK_LENGTH, formatCpf, isValidCpf } from "@/shared/format/cpf";
import { onlyDigits } from "@/shared/validation/text";

export type DocumentKind = "cpf" | "cnpj";
export type Sha256Hex = (text: string) => Promise<string>;

const DIGITS: Record<DocumentKind, number> = { cpf: 11, cnpj: 14 };
const LOGIN_HASH_LENGTH = 40;
export const ADMIN_LOGIN_CPF = "11111111111";

/**
 * Sal e domínio reservado (RFC 2606) de cada tipo: nenhum e-mail é enviado para
 * esses domínios. Mesma regra da API (backend/src/modules/passwordReset/recovery.ts).
 */
const LOGIN_SCHEMES: Record<DocumentKind, { salt: string; domain: string }> = {
  cpf: { salt: "ponto-helo:cpf:v1", domain: "cpf.pontohelo.invalid" },
  cnpj: { salt: "ponto-helo:cnpj:v1", domain: "cnpj.pontohelo.invalid" },
};

const VALIDATORS: Record<DocumentKind, (digits: string) => boolean> = { cpf: isValidCpf, cnpj: isValidCnpj };

/** CPF ou CNPJ já validado. O login do Firebase Auth sai daqui, sem guardar o número. */
export class DocumentId {
  private constructor(
    readonly kind: DocumentKind,
    readonly digits: string,
  ) {}

  /** Tipo pela quantidade de dígitos (11 ou 14); null se inválido ou de um tipo não aceito. */
  static parse(value: string, accepted: readonly DocumentKind[] = ["cpf", "cnpj"]): DocumentId | null {
    const digits = onlyDigits(value);
    const kind = accepted.find((k) => DIGITS[k] === digits.length);
    return kind && VALIDATORS[kind](digits) ? new DocumentId(kind, digits) : null;
  }

  /** O CPF administrativo legado só pode ser usado para login, nunca para cadastro. */
  static parseForLogin(value: string, accepted: readonly DocumentKind[] = ["cpf", "cnpj"]): DocumentId | null {
    if (!/^[\d\s()./-]*$/.test(value)) return null;
    const digits = onlyDigits(value);
    if (digits === ADMIN_LOGIN_CPF && accepted.includes("cpf")) return new DocumentId("cpf", digits);
    return DocumentId.parse(value, accepted);
  }

  /** O Firebase Auth exige formato de e-mail: resumo SHA-256 com sal, um login por documento. */
  async loginId(sha256Hex: Sha256Hex): Promise<string> {
    const { salt, domain } = LOGIN_SCHEMES[this.kind];
    const hash = await sha256Hex(`${salt}:${this.digits}`);
    return `${hash.slice(0, LOGIN_HASH_LENGTH)}@${domain}`;
  }
}

/** Máscara enquanto digita: CPF até 11 números; com mais, CNPJ (se aceito). */
export function formatDocument(value: string, accepted: readonly DocumentKind[] = ["cpf", "cnpj"]): string {
  const digits = onlyDigits(value);
  if (accepted.includes("cnpj") && (digits.length > DIGITS.cpf || !accepted.includes("cpf"))) return maskCnpj(digits);
  return formatCpf(digits);
}

/** Tamanho máximo do campo com máscara. */
export const documentMaskLength = (accepted: readonly DocumentKind[]) => (accepted.includes("cnpj") ? CNPJ_MASK_LENGTH : CPF_MASK_LENGTH);

/** Rótulo do campo: "CPF", "CNPJ" ou "CPF ou CNPJ". */
export const documentLabel = (accepted: readonly DocumentKind[]) => accepted.map((k) => k.toUpperCase()).join(" ou ");

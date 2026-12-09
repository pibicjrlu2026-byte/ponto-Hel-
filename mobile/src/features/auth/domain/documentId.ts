import { isValidCnpj } from "@/features/partner/domain/cnpj";
import { onlyDigits } from "@/shared/validation/text";
import { formatCpf, isValidCpf } from "./cpf";

export type DocumentKind = "cpf" | "cnpj";
export type Sha256Hex = (text: string) => Promise<string>;

const DIGITS: Record<DocumentKind, number> = { cpf: 11, cnpj: 14 };
const LOGIN_HASH_LENGTH = 40;

/**
 * Sal e domínio reservado (RFC 2606) de cada tipo: nenhum e-mail é enviado para
 * esses domínios. Mesma regra da API (backend/src/modules/passwordReset/recovery.ts).
 */
const LOGIN_SCHEMES: Record<DocumentKind, { salt: string; domain: string }> = {
  cpf: { salt: "ponto-helo:cpf:v1", domain: "cpf.pontohelo.invalid" },
  cnpj: { salt: "ponto-helo:cnpj:v1", domain: "cnpj.pontohelo.invalid" },
};

const VALIDATORS: Record<DocumentKind, (digits: string) => boolean> = { cpf: isValidCpf, cnpj: isValidCnpj };

/** "00.000.000/0000-00" */
export const CNPJ_MASK_LENGTH = 18;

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

  /** O Firebase Auth exige formato de e-mail: resumo SHA-256 com sal, um login por documento. */
  async loginId(sha256Hex: Sha256Hex): Promise<string> {
    const { salt, domain } = LOGIN_SCHEMES[this.kind];
    const hash = await sha256Hex(`${salt}:${this.digits}`);
    return `${hash.slice(0, LOGIN_HASH_LENGTH)}@${domain}`;
  }
}

function formatCnpjTyping(digits: string): string {
  return digits
    .slice(0, DIGITS.cnpj)
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

/** Máscara enquanto digita: CPF até 11 números; com mais, CNPJ (se aceito). */
export function formatDocument(value: string, accepted: readonly DocumentKind[] = ["cpf", "cnpj"]): string {
  const digits = onlyDigits(value);
  if (accepted.includes("cnpj") && (digits.length > DIGITS.cpf || !accepted.includes("cpf"))) return formatCnpjTyping(digits);
  return formatCpf(digits);
}

/** Tamanho máximo do campo com máscara. */
export const documentMaskLength = (accepted: readonly DocumentKind[]) => (accepted.includes("cnpj") ? CNPJ_MASK_LENGTH : 14);

/** Rótulo do campo: "CPF", "CNPJ" ou "CPF ou CNPJ". */
export const documentLabel = (accepted: readonly DocumentKind[]) => accepted.map((k) => k.toUpperCase()).join(" ou ");

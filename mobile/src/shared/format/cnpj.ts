import { onlyDigits } from "@/shared/validation/text";

const CNPJ_DIGITS = 14;
const FIRST_WEIGHTS = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const SECOND_WEIGHTS = [6, ...FIRST_WEIGHTS];

/** Valida CNPJ pelos dígitos verificadores. */
export function isValidCnpj(value: string): boolean {
  const cnpj = onlyDigits(value);
  if (cnpj.length !== CNPJ_DIGITS || /^(\d)\1{13}$/.test(cnpj)) return false;
  const checkDigit = (weights: number[]) => {
    const rest = weights.reduce((acc, w, i) => acc + w * Number(cnpj[i]), 0) % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return checkDigit(FIRST_WEIGHTS) === Number(cnpj[12]) && checkDigit(SECOND_WEIGHTS) === Number(cnpj[13]);
}

/** 12345678000195 → 12.345.678/0001-95 (sem validar). */
export function formatCnpj(value: string): string {
  const d = onlyDigits(value);
  return d.length === CNPJ_DIGITS ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : value;
}

/** "00.000.000/0000-00" */
export const CNPJ_MASK_LENGTH = 18;

/** Máscara 00.000.000/0000-00 enquanto a pessoa digita. */
export function maskCnpj(value: string): string {
  return onlyDigits(value)
    .slice(0, CNPJ_DIGITS)
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3/$4")
    .replace(/\/(\d{4})(\d{1,2})$/, "/$1-$2");
}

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

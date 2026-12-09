import { onlyDigits } from "@/shared/validation/text";

const CPF_DIGITS = 11;
/** "000.000.000-00" */
export const CPF_MASK_LENGTH = 14;

/** Valida CPF pelos dígitos verificadores (recusa sequências como 111.111.111-11). */
export function isValidCpf(value: string): boolean {
  const cpf = onlyDigits(value);
  if (cpf.length !== CPF_DIGITS || /^(\d)\1{10}$/.test(cpf)) return false;
  const checkDigit = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return checkDigit(9) === Number(cpf[9]) && checkDigit(10) === Number(cpf[10]);
}

/** Máscara 000.000.000-00 enquanto a pessoa digita. */
export function formatCpf(value: string): string {
  return onlyDigits(value)
    .slice(0, CPF_DIGITS)
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}

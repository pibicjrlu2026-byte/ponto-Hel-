import { onlyDigits } from "@/shared/validation/text";

const LANDLINE_DIGITS = 10;
const MOBILE_DIGITS = 11;
/** "(00) 00000-0000" */
export const PHONE_MASK_LENGTH = 15;

/** DDDs em uso no Brasil (Anatel). */
const DDDS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62,
  63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

/** Máscara (00) 0000-0000 ou (00) 00000-0000 enquanto a pessoa digita. */
export function maskPhone(value: string): string {
  const d = onlyDigits(value).slice(0, MOBILE_DIGITS);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  const ddd = `(${d.slice(0, 2)}) `;
  const rest = d.slice(2);
  const split = d.length === MOBILE_DIGITS ? 5 : 4;
  return rest.length <= split ? ddd + rest : `${ddd}${rest.slice(0, split)}-${rest.slice(split)}`;
}

/** Fixo (DDD + 8 dígitos, começando de 2 a 5) ou celular (DDD + 9 + 8 dígitos). */
export function isValidPhone(value: string): boolean {
  const d = onlyDigits(value);
  if (!DDDS.has(Number(d.slice(0, 2)))) return false;
  if (d.length === MOBILE_DIGITS) return d[2] === "9";
  if (d.length === LANDLINE_DIGITS) return /[2-5]/.test(d[2]!);
  return false;
}

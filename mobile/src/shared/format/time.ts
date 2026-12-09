import { onlyDigits } from "@/shared/validation/text";

const TIME_DIGITS = 4;
/** "00:00" */
export const TIME_MASK_LENGTH = 5;
/** Fim do dia, para quem fecha à meia-noite ou abre 24 horas. */
export const END_OF_DAY = "24:00";

/** Máscara 00:00 enquanto a pessoa digita. */
export function maskTime(value: string): string {
  return onlyDigits(value)
    .slice(0, TIME_DIGITS)
    .replace(/^(\d{2})(\d)/, "$1:$2");
}

/** "08:00" válido; "24:00" só quando permitido (horário de fechar). */
export function isValidTime(value: string, allowEndOfDay = false): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value) || (allowEndOfDay && value === END_OF_DAY);
}

/** "08:30" → 510 minutos desde a meia-noite. */
export function timeToMinutes(value: string): number {
  const [h, m] = value.split(":");
  return Number(h) * 60 + Number(m);
}

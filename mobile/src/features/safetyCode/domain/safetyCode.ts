/** Resposta de GET /api/safety-code (issue #106). */
export type SafetyCodeResponse = {
  code: string;
  previousCode: string | null;
  previousExpiresInS: number;
  expiresInS: number;
  rotatesEveryS: number;
};

/** Código guardado com a hora local em que ele e o anterior vencem. */
export type SafetyCodeSnapshot = { code: string; previousCode: string | null; expiresAt: number; previousExpiresAt: number };

export type SafetyCodeView = { code: string; previousCode: string | null; secondsLeft: number; expired: boolean };

const MS_PER_S = 1000;
const SECONDS_PER_MINUTE = 60;

export function toSnapshot(r: SafetyCodeResponse, receivedAt: number): SafetyCodeSnapshot {
  return {
    code: r.code,
    previousCode: r.previousCode,
    expiresAt: receivedAt + r.expiresInS * MS_PER_S,
    previousExpiresAt: receivedAt + r.previousExpiresInS * MS_PER_S,
  };
}

/** O que mostrar agora: o anterior só enquanto ainda vale; expired pede um código novo. */
export function viewAt(s: SafetyCodeSnapshot, now: number): SafetyCodeView {
  const secondsLeft = Math.max(0, Math.ceil((s.expiresAt - now) / MS_PER_S));
  return { code: s.code, previousCode: s.previousCode && now < s.previousExpiresAt ? s.previousCode : null, secondsLeft, expired: secondsLeft === 0 };
}

/** "4821" vira "48 21" na tela, mais fácil de ler de relance. */
export const displayCode = (code: string) => (code.length === 4 ? `${code.slice(0, 2)} ${code.slice(2)}` : code);

/** Dígito a dígito para o leitor de tela ("4 8 2 1"), em vez de "quatro mil...". */
export const spokenCode = (code: string) => code.split("").join(" ");

/** Minutos inteiros até a troca, arredondados para cima (12:05 vira 13). */
const minutesLeft = (seconds: number) => Math.ceil(Math.max(0, seconds) / SECONDS_PER_MINUTE);

/**
 * "13 min" para a contagem até a troca (issue #153). Em minutos:segundos ("13:14")
 * o texto parecia um horário do dia.
 */
export function formatCountdown(seconds: number): string {
  const min = minutesLeft(seconds);
  return min <= 1 ? "menos de 1 min" : `${min} min`;
}

/** O mesmo texto da tela, por extenso para o leitor de tela (não lê os segundos a cada mudança). */
export function spokenCountdown(seconds: number): string {
  const min = minutesLeft(seconds);
  return min <= 1 ? "Muda em menos de 1 minuto" : `Muda em ${min} minutos`;
}

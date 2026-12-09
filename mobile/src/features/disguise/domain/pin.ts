export type Digest = (data: string) => Promise<string>;

export const PIN_ITERATIONS = 2000;

/**
 * Deriva o hash do PIN com sal e várias rodadas de SHA-256, para que o PIN
 * nunca fique salvo em claro (issues #14 e #15).
 */
export async function derivePinHash(pin: string, salt: string, digest: Digest, iterations = PIN_ITERATIONS): Promise<string> {
  let value = `${salt}:${pin}`;
  for (let i = 0; i < iterations; i++) value = await digest(`${salt}:${value}`);
  return value;
}

/** Comparação em tempo constante para strings de mesmo tamanho. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const FAILURES_PER_LOCKOUT = 5;
const FIRST_LOCKOUT_MS = 30_000;
/** Teto da espera: travar por muito tempo pode impedir o acesso na hora do perigo (issue #143). */
export const MAX_LOCKOUT_MS = 120_000;
/** Depois disso sem errar, a contagem de erros recomeça do zero. */
export const FAILURE_RESET_MS = 15 * 60_000;

/** Espera depois de erros seguidos: 5 erros = 30 s, dobra a cada 5, no máximo 2 min. */
export function lockoutMs(failures: number): number {
  if (failures < FAILURES_PER_LOCKOUT) return 0;
  return Math.min(MAX_LOCKOUT_MS, FIRST_LOCKOUT_MS * 2 ** (Math.floor(failures / FAILURES_PER_LOCKOUT) - 1));
}

/** Contagem depois de mais um erro; erros antigos são esquecidos. */
export function failuresAfter(previous: number, lastFailureAt: number, now: number): number {
  return now - lastFailureAt > FAILURE_RESET_MS ? 1 : previous + 1;
}

/** Quanto falta da espera; nunca passa do teto, mesmo se o relógio do celular mudar. */
export function remainingWait(lockedUntil: number, now: number): number {
  return Math.min(MAX_LOCKOUT_MS, Math.max(0, lockedUntil - now));
}

/**
 * Só conta como tentativa o que tem o tamanho do código salvo: contas comuns
 * de outro tamanho são uso normal da calculadora e não geram espera (issue #143).
 * Instalações antigas não guardavam o tamanho (null): tudo conta, até o próximo acerto.
 */
export const countsAsAttempt = (typedLength: number, codeLength: number | null): boolean => codeLength === null || typedLength === codeLength;

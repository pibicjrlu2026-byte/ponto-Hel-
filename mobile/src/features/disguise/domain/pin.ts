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

/** Espera depois de erros seguidos: 5 erros = 30 s, e dobra a cada 5. */
export function lockoutMs(failures: number): number {
  if (failures < FAILURES_PER_LOCKOUT) return 0;
  return FIRST_LOCKOUT_MS * 2 ** (Math.floor(failures / FAILURES_PER_LOCKOUT) - 1);
}

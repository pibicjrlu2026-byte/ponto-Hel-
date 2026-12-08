import { createHmac, randomBytes } from "node:crypto";

/** Tempo de cada código (issue #106). */
export const CODE_WINDOW_MS = 30 * 60_000;
/** Depois da troca, o código anterior ainda vale por alguns minutos (telas que atualizaram em momentos diferentes). */
export const PREVIOUS_CODE_GRACE_MS = 5 * 60_000;
/** 4 dígitos: fáceis de dizer em voz alta e lidos dígito a dígito pelo leitor de tela. */
export const CODE_DIGITS = 4;
const SECRET_BYTES = 32;
const MS_PER_S = 1000;

export type SafetyCode = {
  code: string;
  /** Código anterior, só durante a tolerância logo depois da troca. */
  previousCode: string | null;
  /** Por quantos segundos o anterior ainda vale (0 sem anterior). */
  previousExpiresInS: number;
  expiresInS: number;
  rotatesEveryS: number;
};

export const newSecret = () => randomBytes(SECRET_BYTES);

export const windowIndex = (now: number) => Math.floor(now / CODE_WINDOW_MS);

/**
 * HMAC-SHA256(segredo do ponto, número da janela) reduzido a 4 dígitos, como
 * no TOTP (RFC 6238). Sem o segredo, que fica só no servidor, não dá para prever o próximo.
 */
export function codeForWindow(secret: Uint8Array, index: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(index));
  const mac = createHmac("sha256", secret).update(counter).digest();
  const offset = mac[mac.length - 1]! & 0x0f;
  const value = mac.readUInt32BE(offset) & 0x7fffffff;
  return String(value % 10 ** CODE_DIGITS).padStart(CODE_DIGITS, "0");
}

export function safetyCodeAt(secret: Uint8Array, now: number): SafetyCode {
  const index = windowIndex(now);
  const sinceRotation = now - index * CODE_WINDOW_MS;
  const inGrace = sinceRotation < PREVIOUS_CODE_GRACE_MS;
  return {
    code: codeForWindow(secret, index),
    previousCode: inGrace ? codeForWindow(secret, index - 1) : null,
    previousExpiresInS: inGrace ? Math.ceil((PREVIOUS_CODE_GRACE_MS - sinceRotation) / MS_PER_S) : 0,
    expiresInS: Math.ceil((CODE_WINDOW_MS - sinceRotation) / MS_PER_S),
    rotatesEveryS: CODE_WINDOW_MS / MS_PER_S,
  };
}

/** Confere um código dito pela pessoa: vale o atual e, na tolerância, o anterior. */
export function matchesSafetyCode(secret: Uint8Array, input: string, now: number): boolean {
  const { code, previousCode } = safetyCodeAt(secret, now);
  const typed = input.replace(/\D/g, "");
  return typed === code || (previousCode !== null && typed === previousCode);
}

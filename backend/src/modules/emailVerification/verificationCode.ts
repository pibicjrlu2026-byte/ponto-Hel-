import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { EmailMessage } from "../passwordReset/recovery.js";

/** O código vale 15 minutos e aceita até 5 tentativas (issue #181). */
export const CODE_TTL_MS = 15 * 60_000;
export const MAX_CODE_ATTEMPTS = 5;
/** Espera mínima entre dois envios para a mesma conta. */
export const RESEND_COOLDOWN_MS = 60_000;
const CODE_DIGITS = 6;
const SALT_BYTES = 16;

/** Pedido de confirmação guardado em users/{uid}/private/emailVerification (só o servidor lê). */
export type PendingVerification = { email: string; codeHash: string; salt: string; expiresAtMs: number; attempts: number; sentAtMs: number };

/** O que fazer com o pedido ao receber um código. */
export type ConfirmDecision =
  | { outcome: "verified"; email: string }
  | { outcome: "wrong_code" }
  | { outcome: "expired" }
  | { outcome: "no_code" }
  | { outcome: "too_many_attempts" };

const hash = (salt: string, code: string) => createHash("sha256").update(`${salt}:${code}`).digest();

/** Código de 6 números. No banco ficam só o sal e o resumo. */
export function newVerificationCode(random: (max: number) => number = randomInt): { code: string; salt: string; codeHash: string } {
  const code = String(random(10 ** CODE_DIGITS)).padStart(CODE_DIGITS, "0");
  const salt = randomBytes(SALT_BYTES).toString("base64url");
  return { code, salt, codeHash: hash(salt, code).toString("hex") };
}

/** Aceita "123 456" ou "123456"; null se não forem 6 números. */
export function parseCode(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 20) return null;
  const code = value.replace(/\s/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}

export function codeMatches(code: string, salt: string, codeHash: string): boolean {
  const expected = Buffer.from(codeHash, "hex");
  const actual = hash(salt, code);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Quanto falta para poder pedir outro código (0 se já pode). */
export function resendWaitMs(pending: PendingVerification | null, now: number): number {
  return pending ? Math.max(0, pending.sentAtMs + RESEND_COOLDOWN_MS - now) : 0;
}

/** Confere o código contra o pedido. Vencido ou sem tentativas, o pedido é descartado. */
export function decideConfirmation(pending: PendingVerification | null, code: string, now: number): ConfirmDecision {
  if (!pending) return { outcome: "no_code" };
  if (now >= pending.expiresAtMs) return { outcome: "expired" };
  if (pending.attempts >= MAX_CODE_ATTEMPTS) return { outcome: "too_many_attempts" };
  if (codeMatches(code, pending.salt, pending.codeHash)) return { outcome: "verified", email: pending.email };
  return pending.attempts + 1 >= MAX_CODE_ATTEMPTS ? { outcome: "too_many_attempts" } : { outcome: "wrong_code" };
}

/** Texto neutro, como o da redefinição de senha: não cita o app nem para que serve. */
export function verificationEmail(to: string, code: string): EmailMessage {
  const subject = "Código de confirmação";
  const text = [
    "Olá,",
    "",
    `Seu código de confirmação é: ${code}`,
    "",
    "Ele vale por 15 minutos.",
    "Se você não pediu, ignore esta mensagem.",
  ].join("\n");
  const html =
    "<p>Olá,</p>" +
    `<p>Seu código de confirmação é: <strong>${code}</strong></p>` +
    "<p>Ele vale por 15 minutos.<br>Se você não pediu, ignore esta mensagem.</p>";
  return { to, subject, text, html };
}

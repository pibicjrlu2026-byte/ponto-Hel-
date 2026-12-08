/** Sem 0/O e 1/I; 32 letras, então o módulo não tem viés. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_LENGTH = 8;
export const INVITE_TTL_HOURS = 48;
export const INVITE_TTL_MS = INVITE_TTL_HOURS * 60 * 60 * 1000;
/** O convite vence um pouco antes no app, para não depender do relógio do aparelho estar certo. */
export const INVITE_CLOCK_MARGIN_MS = 60_000;

export type Contact = { uid: string; name: string };

/** Erro com mensagem que pode ir direto para a tela. */
export class InviteError extends Error {}

export function randomInviteCode(randomBytes: Uint8Array): string {
  return Array.from(randomBytes.slice(0, INVITE_CODE_LENGTH), (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export const normalizeInviteCode = (code: string) => code.trim().toUpperCase();

export function inviteErrorMessage(e: unknown): string {
  return e instanceof InviteError ? e.message : "Código inválido ou vencido.";
}

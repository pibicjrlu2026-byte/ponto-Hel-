const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O e 1/I; 32 letras, sem viés no módulo
export const INVITE_TTL_MS = 48 * 60 * 60 * 1000;

export function randomInviteCode(randomBytes: Uint8Array): string {
  return Array.from(randomBytes.slice(0, 8), (b) => ALPHABET[b % ALPHABET.length]).join("");
}

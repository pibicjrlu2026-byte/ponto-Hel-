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

/** Convite recém-criado, com a hora em que vence (a mesma gravada pelo repositório). */
export type CreatedInvite = { code: string; expiresAt: Date };

export const inviteExpiresAt = (createdAt: number) => new Date(createdAt + INVITE_TTL_MS - INVITE_CLOCK_MARGIN_MS);

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "10/12 às 15:30", no horário do aparelho. */
export function formatInviteExpiry(expiresAt: Date): string {
  return `${pad2(expiresAt.getDate())}/${pad2(expiresAt.getMonth() + 1)} às ${pad2(expiresAt.getHours())}:${pad2(expiresAt.getMinutes())}`;
}

/**
 * Texto enviado pelo "Compartilhar" (issue #161): neutro, sem o nome do app nem
 * palavras como "ajuda", porque pode ser lido por outra pessoa no celular de quem recebe.
 */
export function inviteShareMessage(invite: CreatedInvite): string {
  return `Código: ${invite.code}\nVale até ${formatInviteExpiry(invite.expiresAt)}.`;
}

/** Tirar um contato tira também o aviso em emergência: nunca em um toque só. */
export const removeContactConfirm = (name: string) => ({
  title: `Remover ${name}?`,
  message: "Esta pessoa deixa de receber seus alertas. Para voltar, ela precisa de um convite novo.",
  confirmLabel: "Remover",
});

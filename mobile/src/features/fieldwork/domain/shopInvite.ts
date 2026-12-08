// Convite para o comércio mapeado se cadastrar como estabelecimento (issue #113).
// O código segue o formato dos convites de contato (8 letras, sem 0/O e 1/I).
export { normalizeInviteCode, randomInviteCode } from "@/features/contacts/domain/invite";

/** As regras aceitam até 30 dias; o app usa 29 para não depender do relógio do aparelho. */
export const SHOP_INVITE_TTL_MS = 29 * 24 * 60 * 60 * 1000;

export type ShopInvite = { mappedShopId: string; shopName: string | null; activity: string | null };

/** Erro com mensagem que pode ir direto para a tela. */
export class ShopInviteError extends Error {}

export function shopInviteErrorMessage(e: unknown): string {
  return e instanceof ShopInviteError ? e.message : "Código inválido ou vencido.";
}

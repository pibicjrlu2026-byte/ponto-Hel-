import { apiRequest } from "@/shared/api/client";

export type ShopStage = { stage: string; label: string };

/** Convite por e-mail e etapas dos comércios, pela API (o servidor lê conta e ponto). */
export const fieldworkApi = {
  /** Código da equipe: concede acesso de pesquisadora à conta pessoal autenticada. */
  redeemCode: (code: string) => apiRequest<{ role: "researcher" | "admin"; already: boolean }>("/api/me?action=researcher-code", { method: "POST", body: { code }, auth: true }),
  sendInvite: (shopId: string) => apiRequest<{ code: string; email: string }>("/api/fieldwork/invite", { method: "POST", body: { shopId }, auth: true }),
  geocode: (address: { postalCode: string; street: string; number: string; district?: string; city?: string; state?: string }) =>
    apiRequest<{ coordinates: { lat: number; lng: number } | null }>("/api/points?action=fieldwork-geocode", { method: "POST", body: { address }, auth: true }),
  async stages(): Promise<Record<string, ShopStage>> {
    const { shops } = await apiRequest<{ shops: ({ id: string } & ShopStage)[] }>("/api/fieldwork/stages", { auth: true });
    return Object.fromEntries(shops.map(({ id, stage, label }) => [id, { stage, label }]));
  },
};

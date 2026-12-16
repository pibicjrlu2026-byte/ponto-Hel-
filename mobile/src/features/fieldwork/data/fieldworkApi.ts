import { apiRequest } from "@/shared/api/client";

export type ShopStage = { stage: string; label: string };

/** Etapas dos comércios, pela API (o servidor lê conta e ponto). */
export const fieldworkApi = {
  /** Código da equipe: concede acesso de pesquisadora à conta pessoal autenticada. */
  redeemCode: (code: string) => apiRequest<{ role: "researcher" | "admin"; already: boolean }>("/api/me?action=researcher-code", { method: "POST", body: { code }, auth: true }),
  geocode: (address: { postalCode: string; street: string; number: string; district?: string; city?: string; state?: string }) =>
    apiRequest<{ coordinates: { lat: number; lng: number } | null }>("/api/points?action=fieldwork-geocode", { method: "POST", body: { address }, auth: true }),
  async stages(): Promise<Record<string, ShopStage>> {
    const { shops } = await apiRequest<{ shops: ({ id: string } & ShopStage)[] }>("/api/fieldwork/stages", { auth: true });
    return Object.fromEntries(shops.map(({ id, stage, label }) => [id, { stage, label }]));
  },
};

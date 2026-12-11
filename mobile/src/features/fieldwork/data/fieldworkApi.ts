import { apiRequest } from "@/shared/api/client";

export type ShopStage = { stage: string; label: string };

/** Convite por e-mail e etapas dos comércios, pela API (o servidor lê conta e ponto). */
export const fieldworkApi = {
  sendInvite: (shopId: string) => apiRequest<{ code: string; email: string }>("/api/fieldwork/invite", { method: "POST", body: { shopId }, auth: true }),
  async stages(): Promise<Record<string, ShopStage>> {
    const { shops } = await apiRequest<{ shops: ({ id: string } & ShopStage)[] }>("/api/fieldwork/stages", { auth: true });
    return Object.fromEntries(shops.map(({ id, stage, label }) => [id, { stage, label }]));
  },
};

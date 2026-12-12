import { apiRequest } from "@/shared/api/client";

export type ShopStage = { stage: string; label: string };

/** Convite por e-mail e etapas dos comércios, pela API (o servidor lê conta e ponto). */
export const fieldworkApi = {
  /** Código da equipe: a conta pessoal vira pesquisadora na hora. */
  /** Cadastro "Sou pesquisadora": confere o código antes de criar a conta (sem login). */
  checkCode: (code: string) => apiRequest<{ valid: boolean }>("/api/me?action=researcher-code-check", { method: "POST", body: { code } }).then((r) => r.valid),
  redeemCode: (code: string) => apiRequest<{ granted: true; already: boolean }>("/api/me?action=researcher-code", { method: "POST", body: { code }, auth: true }),
  sendInvite: (shopId: string) => apiRequest<{ code: string; email: string }>("/api/fieldwork/invite", { method: "POST", body: { shopId }, auth: true }),
  async stages(): Promise<Record<string, ShopStage>> {
    const { shops } = await apiRequest<{ shops: ({ id: string } & ShopStage)[] }>("/api/fieldwork/stages", { auth: true });
    return Object.fromEntries(shops.map(({ id, stage, label }) => [id, { stage, label }]));
  },
};

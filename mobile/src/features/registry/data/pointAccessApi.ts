import { apiRequest } from "@/shared/api/client";

/** Senha do primeiro login. `document` é null quando o login é o CPF de quem responde, que não fica guardado. */
export type PointAccess = { document: string | null; password: string };

export const pointAccessApi = {
  /** null: o ponto já entrou (ou criou a própria conta). */
  read: async (pointUid: string) => (await apiRequest<{ access: PointAccess | null }>(`/api/points?action=first-access&id=${encodeURIComponent(pointUid)}`, { auth: true })).access,
  /** Cria a conta de um cadastro que ficou sem CNPJ. */
  issue: async (id: string, document: string) => (await apiRequest<{ access: PointAccess | null }>("/api/points?action=point-access", { method: "POST", auth: true, body: { id, document } })).access,
};

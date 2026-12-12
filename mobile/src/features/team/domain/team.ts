import type { Role } from "@/features/auth/domain/types";

export type Research = "loading" | "none" | "requested" | "researcher";

/**
 * Equipe do projeto: conta pessoal que entrou com o código da equipe
 * (pesquisadora) ou marcada como admin. É um terceiro tipo de usuário: tem o
 * próprio início (o painel) e não usa as funções da usuária comum (pedido de
 * ajuda, contatos, disfarce), para cada perfil ver só o que é dele.
 */
export const isTeam = (role: Role | null, admin: boolean, research: Research): boolean =>
  role === "user" && (admin || research === "researcher");

/**
 * Já dá para saber se a conta é da equipe? O admin chega com o perfil
 * conferido; o papel de pesquisadora, logo depois. Estabelecimento nunca é equipe.
 */
export const teamKnown = (role: Role | null, profileChecked: boolean, research: Research): boolean =>
  role === "company" || (role === "user" && profileChecked && research !== "loading");

import type { Role } from "@/features/auth/domain/types";

export type Research = "loading" | "none" | "requested" | "researcher";

/** Acesso de equipe atribuído à conta pessoal, não um tipo de conta separado. */
export const isTeam = (role: Role | null, admin: boolean, research: Research): boolean =>
  role === "user" && (admin || research === "researcher");

/** Espera o perfil e os acessos carregarem antes de escolher o início da conta. */
export const teamKnown = (role: Role | null, admin: boolean, profileChecked: boolean, research: Research): boolean =>
  role === "company" || (role === "user" && profileChecked && (admin || research !== "loading"));

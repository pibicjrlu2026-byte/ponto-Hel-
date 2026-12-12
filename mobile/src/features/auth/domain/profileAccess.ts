import type { AppMode } from "@/features/onboarding/domain/appMode";
import type { Role } from "./types";

/** Perfil escolhido no Entrar: usuária, estabelecimento ou equipe do projeto. */
export type SignInProfile = AppMode | "team";

/**
 * Perfis separados: cada conta só entra pelo próprio perfil. A mensagem diz só
 * que o documento não é daquele perfil e sugere o outro; nunca confirma que o
 * documento está cadastrado como outro tipo de conta.
 */
export function profileMismatch(chosen: SignInProfile | null, role: Role | null, team = false): string | null {
  if (!role) return null;
  if (chosen === "company" && role !== "company") return "Este CPF não é de um estabelecimento. Tente entrar como Usuária.";
  if (chosen !== "company" && role === "company") return "Este documento não é de uma usuária. Tente entrar como Estabelecimento.";
  if (chosen === "team" && !team) return "Este CPF não é da equipe do projeto. Tente entrar como Usuária.";
  if (chosen !== "team" && team) return "Este CPF não é de uma usuária. Tente entrar como Equipe.";
  return null;
}

/**
 * Entre o login e a conferência do perfil, nada troca o modo do aparelho
 * (senão a conta do outro perfil entraria antes de ser recusada).
 */
let checking = false;
export const profileCheck = {
  get pending() {
    return checking;
  },
  async run<T>(work: () => Promise<T>): Promise<T> {
    checking = true;
    try {
      return await work();
    } finally {
      checking = false;
    }
  },
};

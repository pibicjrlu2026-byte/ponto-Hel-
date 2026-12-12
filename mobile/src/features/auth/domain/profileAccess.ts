import type { AppMode } from "@/features/onboarding/domain/appMode";
import type { Role } from "./types";

/**
 * Perfis separados: a conta de estabelecimento (CPF ou CNPJ) não entra no app
 * da usuária, e a usuária não entra no painel do estabelecimento. O aparelho em
 * modo usuária só aceita conta de usuária; em modo estabelecimento, só de estabelecimento.
 */
export function profileMismatch(mode: AppMode | null, role: Role | null): string | null {
  if (!role) return null;
  if (mode === "company" && role !== "company") return "Esta conta é pessoal. Escolha \"Usuária\" para entrar.";
  if (mode !== "company" && role === "company") return "Esta conta é de estabelecimento. Escolha \"Estabelecimento\" para entrar.";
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

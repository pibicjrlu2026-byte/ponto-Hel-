/**
 * Quem usa este celular, escolhido no primeiro acesso (antes de ter conta).
 * Só a usuária tem o disfarce de calculadora; o estabelecimento abre direto.
 */
export type AppMode = "user" | "company";

export type Gate = "loading" | "tour" | "setup" | "locked" | "open";

/**
 * Instalação antiga, de antes do tour, que já tem código do disfarce é de usuária:
 * nunca pode abrir sem o código só porque o modo ainda não foi gravado.
 */
export function resolveMode(stored: AppMode | null, disguiseConfigured: boolean): AppMode | null {
  return stored ?? (disguiseConfigured ? "user" : null);
}

export function initialGate(mode: AppMode | null, disguiseConfigured: boolean): Gate {
  if (!mode) return "tour";
  if (mode === "company") return "open";
  return disguiseConfigured ? "locked" : "setup";
}

/** Ao ir para segundo plano, só o app da usuária volta para a calculadora. */
export function gateOnBackground(gate: Gate, mode: AppMode | null): Gate {
  return mode === "user" && gate === "open" ? "locked" : gate;
}

/**
 * Troca de modo (fim do tour ou login de uma conta de outro tipo).
 * Virar usuária sem código leva à criação do código antes de qualquer tela.
 */
export function gateAfterModeChange(gate: Gate, mode: AppMode, disguiseConfigured: boolean): Gate {
  if (mode === "company") return "open";
  if (!disguiseConfigured) return "setup";
  return gate === "open" ? "open" : "locked";
}

/** Só o celular do estabelecimento pode refazer o tour: o da usuária perderia o disfarce. */
export const canResetMode = (mode: AppMode | null): boolean => mode === "company";

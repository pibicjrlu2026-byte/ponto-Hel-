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

/**
 * Estados do app que voltam para a calculadora: segundo plano e também
 * "inactive" (apps recentes, central de notificações), para a miniatura não
 * mostrar a tela real (issue #140).
 */
export const locksOn = (appState: string): boolean => appState === "background" || appState === "inactive";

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

/** Só o app da usuária tem disfarce, saída rápida e proteção de tela. */
export const isDisguised = (mode: AppMode | null): boolean => mode === "user";

/** Só o celular do estabelecimento pode refazer o tour: o da usuária perderia o disfarce. */
export const canResetMode = (mode: AppMode | null): boolean => mode === "company";

/**
 * Código principal criado ou trocado (issue #180): o app não abre sozinho.
 * A usuária volta à calculadora e entra digitando o código (a 3ª vez).
 */
/**
 * Conta de estabelecimento logada no aparelho: estabelecimento não tem
 * disfarce, então sai do tour, da criação do código e da calculadora. O login
 * é de uma só conta: atrás da calculadora só estaria o app do estabelecimento.
 */
export const modeFromAccount = (gate: Gate, role: AppMode | null, mode: AppMode | null): AppMode | null =>
  role === "company" && mode !== "company" && gate !== "loading" ? "company" : null;

export const gateAfterNewCode = (mode: AppMode | null): Gate => (mode === "company" ? "open" : "locked");

/** Modo do aparelho: contas pessoais com acesso de equipe abrem direto, sem disfarce. */
export const deviceModeFor = (role: AppMode, team: boolean): AppMode => (team ? "company" : role);

export type Home = "partner" | "team" | "signIn" | "loading" | "accountError" | "map";

/**
 * O que o início mostra. Celular do estabelecimento: Entrar enquanto não há
 * conta (o mapa não aparece antes do login) e espera o perfil depois de entrar.
 * Uma usuária que entra nele vai para o mapa (o ModeSync liga o disfarce).
 */
export function homeFor(mode: AppMode | null, signedIn: boolean, role: AppMode | null, profileChecked = false, team = false, accessChecked = true): Home {
  if (role === "company") return "partner";
  if (role === "user" && !accessChecked) return "loading";
  // Conta pessoal com acesso de equipe: painel, sem mapa nem pedido de ajuda.
  if (role === "user" && team) return "team";
  if (role === "user") return "map";
  if (mode !== "company") return "map";
  if (!signedIn) return "signIn";
  // Logado sem perfil depois da busca (sem rede ou cadastro incompleto): nunca carregando para sempre.
  return profileChecked ? "accountError" : "loading";
}

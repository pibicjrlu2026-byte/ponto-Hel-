/**
 * Quem usa este celular. Sai da conta que entrou; antes disso, é null e o app abre na tela inicial.
 * Só a usuária tem o disfarce de calculadora; o estabelecimento abre direto.
 */
export type AppMode = "user" | "company";

export type Gate = "loading" | "setup" | "locked" | "open";

/**
 * Instalação antiga, de antes do tour, que já tem código do disfarce é de usuária:
 * nunca pode abrir sem o código só porque o modo ainda não foi gravado.
 */
export function resolveMode(stored: AppMode | null, disguiseConfigured: boolean): AppMode | null {
  return stored ?? (disguiseConfigured ? "user" : null);
}

export function initialGate(mode: AppMode | null, disguiseConfigured: boolean): Gate {
  if (mode !== "user") return "open";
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
 * Troca de modo (conta criada ou login de uma conta de outro tipo).
 * Virar usuária sem código leva à criação do código antes de qualquer tela.
 */
export function gateAfterModeChange(gate: Gate, mode: AppMode, disguiseConfigured: boolean): Gate {
  if (mode === "company") return "open";
  if (!disguiseConfigured) return "setup";
  return gate === "open" ? "open" : "locked";
}

/** Só o app da usuária tem disfarce, saída rápida e proteção de tela. */
export const isDisguised = (mode: AppMode | null): boolean => mode === "user";

/**
 * Código principal criado ou trocado (issue #180): o app não abre sozinho.
 * A usuária volta à calculadora e entra digitando o código (a 3ª vez).
 */
/**
 * Conta de estabelecimento logada no aparelho: estabelecimento não tem
 * disfarce, então sai da criação do código e da calculadora. O login
 * é de uma só conta: atrás da calculadora só estaria o app do estabelecimento.
 */
export const modeFromAccount = (gate: Gate, role: AppMode | null, mode: AppMode | null): AppMode | null =>
  role === "company" && mode !== "company" && gate !== "loading" ? "company" : null;

export const gateAfterNewCode = (mode: AppMode | null): Gate => (mode === "company" ? "open" : "locked");

/** Modo do aparelho: contas pessoais com acesso de equipe abrem direto, sem disfarce. */
export const deviceModeFor = (role: AppMode, team: boolean): AppMode => (team ? "company" : role);

export type Home = "partner" | "team" | "start" | "loading" | "accountError" | "map";

/**
 * O que o início mostra. Sem conta: a tela inicial (entrar, criar conta ou ver
 * o mapa). No celular com disfarce, o mapa, que já está atrás da calculadora.
 * Depois de entrar espera o perfil; o ModeSync liga o disfarce da usuária.
 */
export function homeFor(mode: AppMode | null, signedIn: boolean, role: AppMode | null, profileChecked = false, team = false, accessChecked = true): Home {
  if (role === "company") return "partner";
  if (role === "user" && !accessChecked) return "loading";
  // Conta pessoal com acesso de equipe: painel, sem mapa nem pedido de ajuda.
  if (role === "user" && team) return "team";
  if (role === "user") return "map";
  // Logada sem perfil: o mapa abriria sem o botão de alerta e sem explicar por quê.
  if (mode === "user" && !(signedIn && profileChecked)) return "map";
  if (!signedIn) return "start";
  // Logado sem perfil depois da busca (sem rede ou cadastro incompleto): nunca carregando para sempre.
  return profileChecked ? "accountError" : "loading";
}

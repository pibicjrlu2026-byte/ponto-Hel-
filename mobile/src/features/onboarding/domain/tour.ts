import type { AppMode } from "./appMode";

export type TourIcon = "map" | "alert" | "calculator" | "vibrate" | "award" | "user" | "store" | "chart";

/** Perfis com tour: os dois modos do aparelho e a equipe do projeto. */
export type TourProfile = AppMode | "team";

export type TourSlide = { icon: TourIcon; title: string; text: string };

/** Telas do tour do primeiro acesso: textos curtos, uma ideia por tela. */
export const WELCOME: TourSlide = {
  icon: "map",
  title: "Ponto Helô",
  text: "Mapa de comércios preparados para acolher mulheres e chamar ajuda.",
};

export const MODE_OPTIONS: { mode: TourProfile; icon: TourIcon; title: string; text: string }[] = [
  { mode: "user", icon: "user", title: "Eu, para minha segurança", text: "Mapa, pedido de ajuda e app disfarçado." },
  { mode: "company", icon: "store", title: "Meu estabelecimento", text: "Alertas, formação e selo do ponto." },
  // Equipe do projeto: sem disfarce; entra (ou cria conta) com o código da equipe.
  { mode: "team", icon: "chart", title: "Sou pesquisadora do projeto", text: "Painel da equipe, com o código da coordenação. Sem disfarce." },
];

/** Modo do aparelho para quem escolheu no tour: a equipe abre direto, como o estabelecimento. */
export const deviceModeForTour = (choice: TourProfile): AppMode => (choice === "team" ? "company" : choice);

export const MODE_SLIDES: Record<TourProfile, TourSlide[]> = {
  user: [
    { icon: "alert", title: "Ajuda em um toque", text: "O alerta vai para o ponto mais perto e para seus contatos." },
    { icon: "calculator", title: "Disfarce de calculadora", text: "O app abre como calculadora. Só o seu código mostra o mapa." },
  ],
  company: [
    { icon: "vibrate", title: "Alerta discreto", text: "Só vibração, sem o nome dela e com código de segurança." },
    { icon: "award", title: "Formação e selo", text: "Faça a formação. Depois que a equipe aprovar, o ponto aparece no mapa com o selo." },
  ],
  team: [
    { icon: "chart", title: "Painel da equipe", text: "Empresas, protocolos, relatórios e a base ficam nas abas de baixo." },
    { icon: "store", title: "Validar estabelecimentos", text: "Confira o cadastro e ative ou desative o selo com o checklist." },
    { icon: "user", title: "Só funções da equipe", text: "Coleta em campo e aprovações ficam na aba Conta. Para pedir ajuda, use uma conta pessoal." },
  ],
};

export const FINISH_LABEL: Record<TourProfile, string> = { user: "Criar meu código", company: "Começar", team: "Entrar ou criar conta" };

/** Passos do tour: boas-vindas, escolha e as telas do modo escolhido. */
export type TourStep = { kind: "welcome" } | { kind: "choice" } | { kind: "slide"; mode: TourProfile; index: number };

export function nextStep(step: TourStep, chosen: TourProfile | null): TourStep | "finish" {
  if (step.kind === "welcome") return { kind: "choice" };
  if (step.kind === "choice") return chosen ? { kind: "slide", mode: chosen, index: 0 } : step;
  return step.index + 1 < MODE_SLIDES[step.mode].length ? { ...step, index: step.index + 1 } : "finish";
}

export function previousStep(step: TourStep): TourStep {
  if (step.kind === "slide") return step.index > 0 ? { ...step, index: step.index - 1 } : { kind: "choice" };
  return { kind: "welcome" };
}

/** Posição para os pontinhos: boas-vindas, escolha e as telas do modo. */
export function stepPosition(step: TourStep): { index: number; total: number } {
  const total = 2 + MODE_SLIDES[step.kind === "slide" ? step.mode : "user"].length;
  if (step.kind === "welcome") return { index: 0, total };
  if (step.kind === "choice") return { index: 1, total };
  return { index: 2 + step.index, total };
}

/**
 * Versão do tour de cada perfil, tirada do próprio conteúdo: qualquer passo
 * novo ou texto mudado gera outra versão, e toda conta desse perfil (nova ou
 * antiga) vê o tour de novo, do começo.
 */
export function tourVersion(mode: TourProfile): string {
  const text = JSON.stringify([WELCOME, MODE_SLIDES[mode]]);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return `${mode[0]}${h.toString(36)}`;
}

/** A conta precisa ver o tour? Só quando já se sabe o que ela viu (null = ainda carregando). */
export function accountNeedsTour(mode: TourProfile, seenByAccount: string | null | undefined, seenOnDevice: string | null): "show" | "credit" | "none" | "wait" {
  if (seenByAccount === undefined) return "wait";
  const v = tourVersion(mode);
  if (seenByAccount === v) return "none";
  // Acabou de ver este mesmo tour no aparelho (primeiro acesso): só registra na conta.
  if (seenOnDevice === v) return "credit";
  return "show";
}

/** Tour da conta: boas-vindas e as telas do perfil (a escolha de perfil já foi feita). */
export const accountSlides = (mode: TourProfile): TourSlide[] => [WELCOME, ...MODE_SLIDES[mode]];

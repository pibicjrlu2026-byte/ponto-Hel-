import type { AppMode } from "./appMode";

export type TourIcon = "map" | "alert" | "calculator" | "vibrate" | "award" | "user" | "store" | "list" | "report" | "users";

/** Perfis com tour: os dois modos do aparelho e os dois acessos de equipe. */
export type TourProfile = AppMode | "researcher" | "admin";

export type TourSlide = { icon: TourIcon; title: string; text: string };

/** Telas do tour do primeiro acesso: textos curtos, uma ideia por tela. */
export const WELCOME: TourSlide = {
  icon: "map",
  title: "Ponto Helô",
  text: "Mapa de pontos de acolhimento preparados para receber mulheres e chamar ajuda.",
};

export const MODE_OPTIONS: { mode: AppMode; icon: TourIcon; title: string; text: string }[] = [
  { mode: "user", icon: "user", title: "Eu, para minha segurança", text: "Mapa, pedido de ajuda e app disfarçado." },
  { mode: "company", icon: "store", title: "Meu ponto de acolhimento", text: "Alertas, formação e selo do ponto." },
];

export const MODE_SLIDES: Record<TourProfile, TourSlide[]> = {
  user: [
    { icon: "alert", title: "Ajuda em um toque", text: "O alerta vai para o ponto mais perto e para seus contatos." },
    { icon: "calculator", title: "Disfarce de calculadora", text: "O app abre como calculadora. Só o seu código mostra o mapa." },
  ],
  company: [
    { icon: "store", title: "Cadastro e aprovação", text: "Envie os dados do ponto. A administração confere e aprova antes de ele aparecer no mapa." },
    { icon: "vibrate", title: "Alerta discreto", text: "Só vibração, sem o nome dela e com código de segurança." },
    { icon: "award", title: "Formação e selo", text: "Faça a formação e responda às perguntas. Com a aprovação, o ponto ganha o selo no mapa." },
  ],
  researcher: [
    { icon: "store", title: "Cadastre pontos", text: "Um formulário só, no local ou depois. Sem internet, o cadastro fica guardado e é enviado quando a conexão voltar." },
    { icon: "list", title: "Acompanhe os seus", text: "Os pontos que você cadastrou aparecem com os dados completos. Os demais, só com os dados públicos." },
    { icon: "award", title: "Quem aprova é a administração", text: "Seu cadastro fica pendente até uma administradora conferir e aprovar." },
  ],
  admin: [
    { icon: "store", title: "Aprove pontos", text: "Nenhum ponto aparece no mapa sem a sua aprovação. Abra um pendente para conferir os dados e decidir." },
    { icon: "users", title: "Gerencie usuárias", text: "Edite contas, mude o nível de acesso e compartilhe códigos de uso único." },
    { icon: "report", title: "Protocolos e relatórios", text: "Publique a formação, veja os gráficos da base e as métricas da plataforma." },
  ],
};

export const FINISH_LABEL: Record<AppMode, string> = { user: "Criar meu código", company: "Começar" };

/** Passos do tour: boas-vindas, escolha e as telas do modo escolhido. */
export type TourStep = { kind: "welcome" } | { kind: "choice" } | { kind: "slide"; mode: AppMode; index: number };

export function nextStep(step: TourStep, chosen: AppMode | null): TourStep | "finish" {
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

/** Qual tour a conta vê: quem é da equipe vê o da equipe, não o da usuária. */
export const tourProfileOf = (role: AppMode, team: boolean, admin: boolean): TourProfile => (role === "user" && team ? (admin ? "admin" : "researcher") : role);

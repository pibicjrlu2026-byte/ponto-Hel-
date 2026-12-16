import type { FlowState } from "./flow";
import type { TrainingModule } from "./types";

/**
 * Emblemas da formação, do guia "Sistema de Badges e Formação — Protocolo Ponto Helô".
 * Cada lição vira uma fase com a sua medalha; concluir tudo dá o emblema mestre.
 */
export type BadgeIcon = "eye" | "hands" | "message" | "shield" | "ban" | "phone" | "heart" | "pin" | "key" | "scale" | "users" | "book" | "bell" | "ear" | "master" | "step" | "final";

/** Emblema de um módulo, escolhido pela administração no editor de protocolos. */
export type ModuleBadge = { icon: BadgeIcon; motto: string };

/** Textos da formação que a administração edita em cada protocolo. */
export type ProtocolTexts = { sealTitle: string; sealMotto: string; right: string; rightDetail: string; wrong: string; wrongDetail: string; passed: string; failed: string };

export type PhaseBadge = { icon: BadgeIcon; motto: string; slug: string };

const BY_MODULE: Record<string, PhaseBadge> = {
  seguranca: { icon: "eye", motto: "O olhar atento protege.", slug: "helo.badge.phase1.awareness" },
  acolher: { icon: "hands", motto: "Acolher sem julgar.", slug: "helo.badge.phase2.safe.shelter" },
  sigilo: { icon: "message", motto: "Discrição que salva vidas.", slug: "helo.badge.phase3.discreet.call" },
  rede: { icon: "shield", motto: "Conexão imediata à proteção.", slug: "helo.badge.phase4.network.dispatch" },
  "nao-fazer": { icon: "ban", motto: "Saber o que evitar também protege.", slug: "helo.badge.phase5.boundaries" },
};

/** Lição nova (versão futura do protocolo) ganha o escudo, sem frase. */
const FALLBACK: PhaseBadge = { icon: "shield", motto: "", slug: "helo.badge.phase" };

/** Textos recomendados; valem também para protocolo publicado antes de haver edição. */
export const DEFAULT_TEXTS: ProtocolTexts = {
  sealTitle: "Ponto de Acolhimento Certificado",
  sealMotto: "Você é um porto seguro.",
  right: "Excelente decisão.",
  rightDetail: "Você agiu com discrição e preservou a segurança.",
  wrong: "Cuidado.",
  wrongDetail: "Essa ação colocaria a mulher ou a equipe em risco.",
  passed: "Formação concluída. O selo aparece no mapa quando a equipe do projeto aprovar o ponto.",
  failed: "Faltaram alguns acertos. Releia as lições e tente de novo.",
};

export const protocolTexts = (protocol: { texts?: ProtocolTexts }): ProtocolTexts => ({ ...DEFAULT_TEXTS, ...protocol.texts });

const ICONS: ReadonlySet<string> = new Set<BadgeIcon>(["eye", "hands", "message", "shield", "ban", "phone", "heart", "pin", "key", "scale", "users", "book", "bell", "ear"]);

/** O que a administração escolheu; sem escolha (ou com desenho que este app não conhece), o do guia. */
export function phaseBadge(module: Pick<TrainingModule, "id" | "badge">): PhaseBadge {
  const base = BY_MODULE[module.id] ?? FALLBACK;
  if (!module.badge) return base;
  return { ...base, motto: module.badge.motto, icon: ICONS.has(module.badge.icon) ? module.badge.icon : base.icon };
}

/** Lições já concluídas: todos os passos dela (inclusive as repetições) ficaram para trás. */
export function earnedModules(s: Pick<FlowState, "phase" | "steps" | "index">, moduleCount: number): boolean[] {
  if (s.phase === "result") return Array.from({ length: moduleCount }, () => true);
  if (s.phase !== "playing") return Array.from({ length: moduleCount }, () => false);
  return Array.from({ length: moduleCount }, (_, m) => {
    const last = s.steps.reduce((acc, st, i) => (st.moduleIndex === m ? i : acc), -1);
    return last >= 0 && last < s.index;
  });
}

import type { FlowState } from "./flow";
import type { TrainingModule } from "./types";

/**
 * Emblemas da formação, do guia "Sistema de Badges e Formação — Protocolo Ponto Helô".
 * Cada lição vira uma fase com a sua medalha; concluir tudo dá o emblema mestre.
 */
export type BadgeIcon = "eye" | "hands" | "message" | "shield" | "ban" | "master" | "step" | "final";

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

export const MASTER_BADGE = {
  title: "Ponto de Apoio Certificado",
  motto: "Você é um porto seguro.",
  slug: "helo.badge.master.certified",
} as const;

export const FEEDBACK_TEXT = {
  right: "Excelente decisão.",
  rightDetail: "Você agiu com discrição e preservou a segurança.",
  wrong: "Cuidado.",
  wrongDetail: "Essa ação exporia a vítima ou a equipe a risco.",
  passed: "Protocolo concluído com êxito. Seu estabelecimento agora é um Ponto de Apoio Certificado.",
  failed: "Não atingiu o índice mínimo. Revise os pontos críticos e refaça em breve.",
} as const;

export function phaseBadge(module: Pick<TrainingModule, "id">): PhaseBadge {
  return BY_MODULE[module.id] ?? FALLBACK;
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

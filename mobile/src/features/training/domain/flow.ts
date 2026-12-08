import type { Answers, SubmitResult, TrainingModule, TrainingProtocol } from "./types";

/**
 * Passo a passo da formação: visão geral → para cada módulo, apresentação,
 * conteúdo e perguntas → envio → resultado.
 */
export type FlowPhase = "overview" | "intro" | "content" | "questions" | "result";
export type FlowState = { phase: FlowPhase; moduleIndex: number; answers: Answers; result: SubmitResult | null };

export const initialFlow: FlowState = { phase: "overview", moduleIndex: 0, answers: {}, result: null };

export const currentModule = (protocol: TrainingProtocol, s: FlowState): TrainingModule | undefined => protocol.modules[s.moduleIndex];

export const isLastModule = (protocol: TrainingProtocol, s: FlowState) => s.moduleIndex >= protocol.modules.length - 1;

export const progressLabel = (protocol: TrainingProtocol, s: FlowState) => `Módulo ${s.moduleIndex + 1} de ${protocol.modules.length}`;

export const startFlow = (s: FlowState): FlowState => ({ ...s, phase: "intro", moduleIndex: 0, result: null });

export function selectAnswer(s: FlowState, moduleId: string, questionId: string, option: number): FlowState {
  return { ...s, answers: { ...s.answers, [moduleId]: { ...s.answers[moduleId], [questionId]: option } } };
}

export function moduleAnswered(module: TrainingModule, answers: Answers): boolean {
  return module.questions.every((q) => answers[module.id]?.[q.id] !== undefined);
}

/** Avança dentro do módulo ou para o próximo. Nas perguntas do último módulo não avança: aí é o envio. */
export function nextStep(protocol: TrainingProtocol, s: FlowState): FlowState {
  if (s.phase === "intro") return { ...s, phase: "content" };
  if (s.phase === "content") return { ...s, phase: "questions" };
  if (s.phase !== "questions") return s;
  const module = currentModule(protocol, s);
  if (!module || !moduleAnswered(module, s.answers) || isLastModule(protocol, s)) return s;
  return { ...s, phase: "intro", moduleIndex: s.moduleIndex + 1 };
}

export const withResult = (s: FlowState, result: SubmitResult): FlowState => ({ ...s, phase: "result", result });

/** Tentar de novo começa do primeiro módulo, sem as respostas anteriores. */
export const retryFlow = (): FlowState => startFlow(initialFlow);

/** Títulos dos módulos com algum erro, para a pessoa saber o que rever (sem revelar respostas). */
export function modulesToReview(protocol: TrainingProtocol, result: SubmitResult): string[] {
  const missed = new Set(result.modules.filter((m) => m.correct < m.total).map((m) => m.moduleId));
  return protocol.modules.filter((m) => missed.has(m.id)).map((m) => m.title);
}

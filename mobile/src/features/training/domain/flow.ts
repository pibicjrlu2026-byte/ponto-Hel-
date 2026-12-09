import type { Answers, SubmitResult, TrainingModule, TrainingProtocol, TrainingQuestion } from "./types";

/**
 * Formação em formato de jogo: cada módulo vira uma lição curta e as perguntas
 * aparecem uma por vez, com resposta na hora. Errou: a pergunta volta no fim do
 * módulo para treinar. A nota enviada é sempre a da primeira resposta.
 */
export type Step =
  | { kind: "lesson"; moduleIndex: number }
  | { kind: "question"; moduleIndex: number; questionIndex: number; retry: boolean };

/** correct null: não deu para conferir agora (sem internet); a resposta vale no envio. */
export type Feedback = { correct: boolean | null; answer: number | null };

export type FlowPhase = "overview" | "playing" | "result";
/** Acertos de primeira contados no aparelho (só as perguntas corrigidas na hora). */
export type FirstTry = { correct: number; total: number };
export type FlowState = {
  phase: FlowPhase;
  steps: Step[];
  index: number;
  selected: number | null;
  feedback: Feedback | null;
  answers: Answers;
  xp: number;
  streak: number;
  bestStreak: number;
  firstTry: FirstTry;
  result: SubmitResult | null;
};

export const XP_PER_CORRECT = 10;

export const initialFlow: FlowState = {
  phase: "overview",
  steps: [],
  index: 0,
  selected: null,
  feedback: null,
  answers: {},
  xp: 0,
  streak: 0,
  bestStreak: 0,
  firstTry: { correct: 0, total: 0 },
  result: null,
};

export function buildSteps(protocol: TrainingProtocol): Step[] {
  return protocol.modules.flatMap((m, moduleIndex) => [
    { kind: "lesson", moduleIndex } as Step,
    ...m.questions.map((_, questionIndex): Step => ({ kind: "question", moduleIndex, questionIndex, retry: false })),
  ]);
}

export const startFlow = (protocol: TrainingProtocol): FlowState => ({ ...initialFlow, phase: "playing", steps: buildSteps(protocol) });

export const currentStep = (s: FlowState): Step | undefined => s.steps[s.index];

export function stepModule(protocol: TrainingProtocol, step: Step): TrainingModule | undefined {
  return protocol.modules[step.moduleIndex];
}

export function stepQuestion(protocol: TrainingProtocol, step: Step): TrainingQuestion | undefined {
  return step.kind === "question" ? stepModule(protocol, step)?.questions[step.questionIndex] : undefined;
}

/** Fração concluída, de 0 a 1 (sobe quando a pessoa responde ou passa a lição). */
export function progressOf(s: FlowState): number {
  if (s.phase === "result") return 1;
  if (s.steps.length === 0) return 0;
  return (s.index + (s.feedback ? 1 : 0)) / s.steps.length;
}

export function selectOption(s: FlowState, option: number): FlowState {
  return s.feedback ? s : { ...s, selected: option };
}


/** Aplica a correção da pergunta atual: guarda a 1ª resposta, soma pontos e repete a pergunta errada. */
export function applyFeedback(protocol: TrainingProtocol, s: FlowState, feedback: Feedback): FlowState {
  const step = currentStep(s);
  const module = step && stepModule(protocol, step);
  const question = step && stepQuestion(protocol, step);
  if (!step || step.kind !== "question" || !module || !question || s.selected === null || s.feedback) return s;

  const first = s.answers[module.id]?.[question.id] === undefined;
  const answers = first ? { ...s.answers, [module.id]: { ...s.answers[module.id], [question.id]: s.selected } } : s.answers;
  const right = feedback.correct === true;
  const streak = right ? s.streak + 1 : 0;
  let steps = s.steps;
  if (feedback.correct === false && !step.retry) {
    const lastOfModule = s.steps.reduce((last, st, i) => (st.moduleIndex === step.moduleIndex ? i : last), s.index);
    steps = [...s.steps.slice(0, lastOfModule + 1), { ...step, retry: true }, ...s.steps.slice(lastOfModule + 1)];
  }
  const counts = first && feedback.correct !== null;
  const firstTry = counts ? { correct: s.firstTry.correct + (right ? 1 : 0), total: s.firstTry.total + 1 } : s.firstTry;
  return {
    ...s,
    steps,
    answers,
    firstTry,
    feedback,
    xp: s.xp + (right && !step.retry ? XP_PER_CORRECT : 0),
    streak,
    bestStreak: Math.max(s.bestStreak, streak),
  };
}

/** A pessoa pode seguir: lição lida ou pergunta já corrigida. */
export function canContinue(s: FlowState): boolean {
  const step = currentStep(s);
  return step?.kind === "lesson" || s.feedback !== null;
}

export const isLastStep = (s: FlowState) => s.index >= s.steps.length - 1;

/** Id do módulo que termina ao sair do passo atual (para registrar o progresso), ou null. */
export function moduleEndingHere(protocol: TrainingProtocol, s: FlowState): string | null {
  const step = currentStep(s);
  if (!step) return null;
  const next = s.steps[s.index + 1];
  return !next || next.moduleIndex !== step.moduleIndex ? (stepModule(protocol, step)?.id ?? null) : null;
}

export function advance(s: FlowState): FlowState {
  if (!canContinue(s) || isLastStep(s)) return s;
  return { ...s, index: s.index + 1, selected: null, feedback: null };
}

export const withResult = (s: FlowState, result: SubmitResult): FlowState => ({ ...s, phase: "result", result });

/** Tentar de novo começa do primeiro módulo, sem as respostas anteriores. */
export const retryFlow = (protocol: TrainingProtocol): FlowState => startFlow(protocol);

/** Acertos de primeira pela correção do servidor. */
export function firstTryCount(result: SubmitResult): FirstTry {
  return result.modules.reduce((acc, m) => ({ correct: acc.correct + m.correct, total: acc.total + m.total }), { correct: 0, total: 0 });
}

/**
 * "De primeira" no fim da formação (issue #152). Ao rever uma formação já
 * concluída o servidor não corrige de novo (modules vem vazio): vale a contagem
 * feita no aparelho. null quando não há o que mostrar.
 */
export function firstTrySummary(s: FlowState, result: SubmitResult): FirstTry | null {
  const server = firstTryCount(result);
  if (server.total > 0) return server;
  return s.firstTry.total > 0 ? s.firstTry : null;
}

/** Saiu no meio: há respostas ou lições passadas que seriam perdidas. */
export const hasProgress = (s: FlowState) => s.phase === "playing" && (s.index > 0 || s.feedback !== null);

/** Títulos dos módulos com algum erro, para a pessoa saber o que rever. */
export function modulesToReview(protocol: TrainingProtocol, result: SubmitResult): string[] {
  const missed = new Set(result.modules.filter((m) => m.correct < m.total).map((m) => m.moduleId));
  return protocol.modules.filter((m) => missed.has(m.id)).map((m) => m.title);
}

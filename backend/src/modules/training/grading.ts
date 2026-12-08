import type { TrainingModule } from "./protocol.js";

/** Nota mínima, em porcentagem de acertos em todas as perguntas. */
export const PASS_THRESHOLD_PERCENT = 80;
const MAX_ANSWER_KEYS = 50;

/** Respostas por módulo e pergunta: índice da opção escolhida. */
export type Answers = Record<string, Record<string, number>>;

/** Resultado por módulo sem dizer quais perguntas erraram nem qual era a certa. */
export type ModuleResult = { moduleId: string; correct: number; total: number };
export type GradeResult = { score: number; passed: boolean; threshold: number; modules: ModuleResult[] };

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) && Object.keys(value).length <= MAX_ANSWER_KEYS;

export function parseAnswers(raw: unknown): Answers | null {
  if (!isPlainObject(raw)) return null;
  const answers: Answers = {};
  for (const [moduleId, byQuestion] of Object.entries(raw)) {
    if (!isPlainObject(byQuestion) || !Object.values(byQuestion).every(Number.isInteger)) return null;
    answers[moduleId] = byQuestion as Record<string, number>;
  }
  return answers;
}

export function grade(modules: TrainingModule[], answers: Answers): GradeResult {
  const results = modules.map((m) => ({
    moduleId: m.id,
    correct: m.questions.filter((q) => answers[m.id]?.[q.id] === q.answer).length,
    total: m.questions.length,
  }));
  const correct = results.reduce((sum, r) => sum + r.correct, 0);
  const total = results.reduce((sum, r) => sum + r.total, 0);
  const score = total === 0 ? 0 : Math.round((correct / total) * 100);
  return { score, passed: score >= PASS_THRESHOLD_PERCENT, threshold: PASS_THRESHOLD_PERCENT, modules: results };
}

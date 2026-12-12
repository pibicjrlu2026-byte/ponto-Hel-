/** Protocolo como a equipe edita (com gabarito), no formato do POST /api/admin/training/publish. */
export type DraftQuestion = { id: string; prompt: string; options: string[]; answer: number };
export type DraftModule = { id: string; title: string; summary: string; content: string[]; questions: DraftQuestion[] };
export type StaffProtocol = { version: number; publishedAt: string; graceDays: number; reviewNote: string | null; modules: DraftModule[] };

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 5;

/** ID novo e estável o bastante dentro do módulo: m2-q4, m2-q5… */
export function nextQuestionId(module: DraftModule): string {
  const used = new Set(module.questions.map((q) => q.id));
  let n = module.questions.length + 1;
  while (used.has(`${module.id}-q${n}`)) n++;
  return `${module.id}-q${n}`;
}

/** O que impede publicar; null se está tudo certo. */
export function questionProblem(q: DraftQuestion): string | null {
  if (!q.prompt.trim()) return "Escreva a pergunta.";
  const filled = q.options.filter((o) => o.trim());
  if (filled.length < MIN_OPTIONS || filled.length !== q.options.length) return `Preencha de ${MIN_OPTIONS} a ${MAX_OPTIONS} respostas.`;
  if (q.answer < 0 || q.answer >= q.options.length) return "Marque a resposta certa.";
  return null;
}

export function replaceQuestion(modules: DraftModule[], moduleId: string, question: DraftQuestion): DraftModule[] {
  return modules.map((m) => {
    if (m.id !== moduleId) return m;
    const exists = m.questions.some((q) => q.id === question.id);
    return { ...m, questions: exists ? m.questions.map((q) => (q.id === question.id ? question : q)) : [...m.questions, question] };
  });
}

export function removeQuestion(modules: DraftModule[], moduleId: string, questionId: string): DraftModule[] {
  return modules.map((m) => (m.id === moduleId ? { ...m, questions: m.questions.filter((q) => q.id !== questionId) } : m));
}

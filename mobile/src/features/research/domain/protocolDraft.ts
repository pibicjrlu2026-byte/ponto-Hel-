import type { ModuleBadge, ProtocolTexts } from "@/features/training/domain/badges";

/** Protocolo como a equipe edita (com gabarito), no formato do POST /api/admin/training/publish. */
export type DraftQuestion = { id: string; prompt: string; options: string[]; answer: number };
export type DraftModule = { id: string; title: string; summary: string; content: string[]; questions: DraftQuestion[]; badge?: ModuleBadge };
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

/** Protocolo da biblioteca da equipe (vários; um é o padrão, o que os estabelecimentos fazem). */
export type LibrarySummary = {
  id: string;
  name: string;
  description: string;
  isDefault: boolean;
  publishedVersion: number | null;
  modules: number;
  questions: number;
  /** Todo módulo tem título, resumo, conteúdo e pergunta: pode virar padrão. */
  complete: boolean;
  updatedAt: string;
};
export type LibraryDraft = { graceDays: number; reviewNote: string | null; modules: DraftModule[]; texts?: ProtocolTexts };
export type LibraryEntry = Omit<LibrarySummary, "modules" | "questions" | "complete"> & { draft: LibraryDraft };

/** ID do módulo novo: m1, m2… sem repetir. */
export function nextModuleId(modules: DraftModule[]): string {
  const used = new Set(modules.map((m) => m.id));
  let n = modules.length + 1;
  while (used.has(`m${n}`)) n++;
  return `m${n}`;
}

export const newModule = (modules: DraftModule[]): DraftModule => ({ id: nextModuleId(modules), title: `Módulo ${modules.length + 1}`, summary: "", content: [], questions: [] });

export const replaceModule = (modules: DraftModule[], module: DraftModule): DraftModule[] => modules.map((m) => (m.id === module.id ? module : m));

export const removeModule = (modules: DraftModule[], id: string): DraftModule[] => modules.filter((m) => m.id !== id);

/** Conteúdo do módulo: um parágrafo por bloco separado por linha em branco. */
export const contentToText = (content: string[]): string => content.join("\n\n");
export const textToContent = (text: string): string[] =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

/** O que falta para o módulo poder ser publicado; null se está pronto. */
export function moduleProblem(m: DraftModule): string | null {
  if (!m.title.trim()) return "Dê um título ao módulo.";
  if (!m.summary.trim()) return "Escreva o resumo do módulo.";
  if (m.content.length === 0) return "Escreva o conteúdo do módulo.";
  if (m.questions.length === 0) return "Inclua ao menos uma pergunta.";
  return null;
}

/** O que impede tornar padrão; null se pode publicar. */
export function protocolProblem(modules: DraftModule[]): string | null {
  if (modules.length === 0) return "Inclua ao menos um módulo.";
  const i = modules.findIndex((m) => moduleProblem(m) !== null);
  return i < 0 ? null : `Módulo ${i + 1}: ${moduleProblem(modules[i]!)}`;
}

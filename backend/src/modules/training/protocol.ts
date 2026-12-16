import { createHash } from "node:crypto";
import { parseBadge, parseTexts, type ModuleBadge, type ProtocolTexts } from "./presentation.js";

/** Prazo padrão para concluir uma nova versão do protocolo. */
export const DEFAULT_GRACE_DAYS = 30;
const MAX_GRACE_DAYS = 365;
export const ID_PATTERN = /^[a-z0-9-]{1,40}$/;
export const MAX_MODULES = 20;
export const MAX_QUESTIONS_PER_MODULE = 10;
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;

export type Question = { id: string; prompt: string; options: string[]; answer: number };
export type TrainingModule = { id: string; title: string; summary: string; content: string[]; questions: Question[]; badge?: ModuleBadge };

/** O que a equipe escreve; versão, data e hash são definidos na publicação. */
export type ProtocolDraft = { graceDays: number; reviewNote: string | null; modules: TrainingModule[]; texts?: ProtocolTexts };

export type Protocol = ProtocolDraft & { version: number; publishedAt: number; contentHash: string };

export type PublicQuestion = Omit<Question, "answer">;
export type PublicModule = Omit<TrainingModule, "questions"> & { questions: PublicQuestion[] };
export type PublicProtocol = Omit<Protocol, "modules"> & { modules: PublicModule[] };

/** Hash do conteúdo completo (com gabarito): identifica exatamente o que a pessoa estudou. */
export const contentHash = (modules: TrainingModule[], texts?: ProtocolTexts) =>
  createHash("sha256")
    .update(JSON.stringify(texts ? [modules, texts] : modules))
    .digest("hex");

export function withoutAnswers(protocol: Protocol): PublicProtocol {
  return {
    ...protocol,
    modules: protocol.modules.map((m) => ({ ...m, questions: m.questions.map(({ answer: _answer, ...q }) => q) })),
  };
}

export function publish(draft: ProtocolDraft, version: number, publishedAt: number): Protocol {
  return { ...draft, version, publishedAt, contentHash: contentHash(draft.modules, draft.texts) };
}

const isText = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const isTextList = (value: unknown, min: number, max: number): value is string[] =>
  Array.isArray(value) && value.length >= min && value.length <= max && value.every(isText);
const hasUniqueIds = (items: { id: string }[]) => new Set(items.map((i) => i.id)).size === items.length;

export function parseQuestion(raw: unknown): Question | null {
  const q = (raw ?? {}) as Partial<Record<keyof Question, unknown>>;
  if (typeof q.id !== "string" || !ID_PATTERN.test(q.id) || !isText(q.prompt) || !isTextList(q.options, MIN_OPTIONS, MAX_OPTIONS)) return null;
  if (!Number.isInteger(q.answer) || (q.answer as number) < 0 || (q.answer as number) >= q.options.length) return null;
  return { id: q.id, prompt: q.prompt, options: q.options, answer: q.answer as number };
}

function parseModule(raw: unknown): TrainingModule | null {
  const m = (raw ?? {}) as Partial<Record<keyof TrainingModule, unknown>>;
  if (typeof m.id !== "string" || !ID_PATTERN.test(m.id) || !isText(m.title) || !isText(m.summary) || !isTextList(m.content, 1, Infinity)) return null;
  if (!Array.isArray(m.questions) || m.questions.length === 0 || m.questions.length > MAX_QUESTIONS_PER_MODULE) return null;
  const questions = m.questions.map(parseQuestion);
  if (questions.some((q) => q === null) || !hasUniqueIds(questions as Question[])) return null;
  const badge = parseBadge(m.badge);
  if (badge === null) return null;
  return { id: m.id, title: m.title, summary: m.summary, content: m.content, questions: questions as Question[], ...(badge ? { badge } : {}) };
}

/** Valida o rascunho enviado pela equipe; null se algo estiver fora do formato. */
export function parseProtocolDraft(raw: unknown): ProtocolDraft | null {
  const d = (raw ?? {}) as { graceDays?: unknown; reviewNote?: unknown; modules?: unknown; texts?: unknown };
  const graceDays = d.graceDays ?? DEFAULT_GRACE_DAYS;
  if (!Number.isInteger(graceDays) || (graceDays as number) < 1 || (graceDays as number) > MAX_GRACE_DAYS) return null;
  if (d.reviewNote !== undefined && d.reviewNote !== null && !isText(d.reviewNote)) return null;
  if (!Array.isArray(d.modules) || d.modules.length === 0 || d.modules.length > MAX_MODULES) return null;
  const modules = d.modules.map(parseModule);
  if (modules.some((m) => m === null) || !hasUniqueIds(modules as TrainingModule[])) return null;
  const texts = parseTexts(d.texts);
  if (texts === null) return null;
  return { graceDays: graceDays as number, reviewNote: (d.reviewNote as string | undefined) ?? null, modules: modules as TrainingModule[], ...(texts ? { texts } : {}) };
}

/** Só publica de novo se o conteúdo (com gabarito) mudou: rodar o script duas vezes não cria versão nem prazo. */
export const needsPublish = (current: Pick<Protocol, "contentHash"> | null, draft: ProtocolDraft) =>
  current?.contentHash !== contentHash(draft.modules, draft.texts);

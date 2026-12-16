import type { ModuleBadge, ProtocolTexts } from "./badges";

export type TrainingQuestion = { id: string; prompt: string; options: string[] };
export type TrainingModule = { id: string; title: string; summary: string; content: string[]; questions: TrainingQuestion[]; badge?: ModuleBadge };

/** Protocolo atual, sem o gabarito (ele nunca sai do servidor). */
export type TrainingProtocol = {
  version: number;
  publishedAt: string;
  graceDays: number;
  contentHash: string;
  reviewNote: string | null;
  modules: TrainingModule[];
  texts?: ProtocolTexts;
};

export type TrainingState = "nao_iniciada" | "em_dia" | "atualizacao_pendente" | "vencida";

export type CompletedTraining = { version: number; completedAt: string; score: number; dueAt: string | null };

/** Formação de quem está usando o app (dona ou equipe): ela vale por pessoa. */
export type PersonalTraining = { version: number; completedAt: string; score: number };

/**
 * state, dueAt e completed são do ponto (o selo); mine é de quem pede.
 * mine e role são opcionais para o app funcionar com a API anterior.
 */
export type TrainingStatus = {
  state: TrainingState;
  visibleOnMap: boolean;
  dueAt: string | null;
  completed: CompletedTraining | null;
  mine?: PersonalTraining | null;
  role?: "owner";
};

/** Resposta de GET /api/training; status é null quando a conta não é dona de um ponto. */
export type TrainingView = { protocol: TrainingProtocol | null; status: TrainingStatus | null };

/** Respostas por módulo e por pergunta: índice da opção escolhida. Ficam só na memória. */
export type Answers = Record<string, Record<string, number>>;

/** Resposta de POST /api/training/check. */
export type CheckResult = { correct: boolean; answer: number };

export type ModuleScore = { moduleId: string; correct: number; total: number };

export type SubmitResult = {
  passed: boolean;
  score: number;
  threshold: number;
  modules: ModuleScore[];
  alreadyCompleted: boolean;
  training: CompletedTraining | null;
};

/** Selo público do ponto, como vem de GET /api/points. */
export type TrainingBadge = { version: number; completedAt: string; status: "em_dia" | "atualizacao_pendente" };

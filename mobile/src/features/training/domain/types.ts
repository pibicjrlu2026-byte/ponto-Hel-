import type { ModuleBadge, ProtocolTexts } from "./badges";

export type TrainingQuestion = { id: string; prompt: string; options: string[] };
export type TrainingModule = { id: string; title: string; summary: string; content: string[]; questions: TrainingQuestion[]; badge?: ModuleBadge };

/** Protocolo no ar, sem o gabarito (ele nunca sai do servidor). id e name faltam só na API anterior. */
export type TrainingProtocol = {
  id?: string;
  name?: string;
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

/** Uma formação do histórico: cada protocolo e versão conta uma vez. */
export type CompletedProtocol = { protocolId: string; name: string; version: number; completedAt: string; score: number };

/** Um protocolo no ar e se falta fazer; completed pode ser de uma versão anterior. */
export type ProtocolItem = { protocol: TrainingProtocol; pending: boolean; completed: Pick<CompletedProtocol, "version" | "completedAt" | "score"> | null };

/**
 * Situação do ponto (o selo), somando todos os protocolos no ar.
 */
export type TrainingStatus = {
  state: TrainingState;
  visibleOnMap: boolean;
  dueAt: string | null;
  completed: CompletedTraining | null;
};

/** Resposta de GET /api/training; status é null quando a conta não é dona de um ponto. */
export type TrainingView = { protocol: TrainingProtocol | null; status: TrainingStatus | null; protocols?: ProtocolItem[]; history?: CompletedProtocol[] };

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
  /** Nomes dos protocolos que ainda faltam para o ponto ficar em dia. */
  remaining?: string[];
};

/** Selo público do ponto, como vem de GET /api/points. */
export type TrainingBadge = { version: number; completedAt: string; status: "em_dia" | "atualizacao_pendente" };

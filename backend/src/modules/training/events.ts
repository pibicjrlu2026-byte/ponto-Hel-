export type TrainingEventType =
  | "cadastro"
  | "inicio"
  | "modulo_concluido"
  | "concluida"
  | "reprovada"
  | "versao_publicada"
  | "notificada"
  | "vencida_lida";

/** Sem IP nem user agent: o registro serve para auditoria, não para rastrear pessoas. */
export type TrainingEventMetadata = {
  contentHash: string;
  protocolId?: string;
  score?: number;
  moduleId?: string;
  appVersion?: string;
  dueAt?: number;
  sent?: number;
};

/** Registro só de inclusão em points/{uid}/trainingEvents. */
export type TrainingEvent = { type: TrainingEventType; version: number; at: number; actorUid: string; metadata: TrainingEventMetadata };

const APP_VERSION_PATTERN = /^[0-9A-Za-z.+-]{1,32}$/;

export const parseAppVersion = (value: unknown): string | undefined =>
  typeof value === "string" && APP_VERSION_PATTERN.test(value) ? value : undefined;

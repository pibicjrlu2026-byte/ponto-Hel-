import { apiRequest } from "@/shared/api/client";
import { buildInfo } from "@/shared/config/buildInfo";
import type { Answers, CheckResult, SubmitResult, TrainingView } from "../domain/types";

/** Protocolo e versão que estão na tela. */
export type ProtocolRef = { protocolId?: string; version: number };

export interface TrainingRepository {
  load(): Promise<TrainingView>;
  /** Registra início (sem módulo) ou fim de um módulo. */
  progress(ref: ProtocolRef, moduleId?: string): Promise<void>;
  /** Corrige uma pergunta na hora (formação em formato de jogo). */
  check(ref: ProtocolRef, moduleId: string, questionId: string, option: number): Promise<CheckResult>;
  submit(ref: ProtocolRef, answers: Answers): Promise<SubmitResult>;
}

/** Protocolo mudou durante a formação: recarregar com GET /api/training. */
export const VERSION_CHANGED_STATUS = 409;

const appVersion = () => buildInfo().version;

export const apiTrainingRepository: TrainingRepository = {
  load: () => apiRequest<TrainingView>("/api/training", { auth: true }),

  async progress(ref, moduleId) {
    await apiRequest("/api/training/progress", { method: "POST", auth: true, body: { ...ref, appVersion: appVersion(), ...(moduleId ? { moduleId } : {}) } });
  },

  check: (ref, moduleId, questionId, option) =>
    apiRequest<CheckResult>("/api/training/check", { method: "POST", auth: true, body: { ...ref, moduleId, questionId, option } }),

  submit: (ref, answers) =>
    apiRequest<SubmitResult>("/api/training/submit", { method: "POST", auth: true, body: { ...ref, answers, appVersion: appVersion() } }),
};

import { apiRequest } from "@/shared/api/client";
import { buildInfo } from "@/shared/config/buildInfo";
import type { Answers, CheckResult, SubmitResult, TrainingView } from "../domain/types";

export interface TrainingRepository {
  load(): Promise<TrainingView>;
  /** Registra início (sem módulo) ou fim de um módulo. */
  progress(version: number, moduleId?: string): Promise<void>;
  /** Corrige uma pergunta na hora (formação em formato de jogo). */
  check(version: number, moduleId: string, questionId: string, option: number): Promise<CheckResult>;
  submit(version: number, answers: Answers): Promise<SubmitResult>;
}

/** Protocolo mudou durante a formação: recarregar com GET /api/training. */
export const VERSION_CHANGED_STATUS = 409;

const appVersion = () => buildInfo().version;

export const apiTrainingRepository: TrainingRepository = {
  load: () => apiRequest<TrainingView>("/api/training", { auth: true }),

  async progress(version, moduleId) {
    await apiRequest("/api/training/progress", { method: "POST", auth: true, body: { version, appVersion: appVersion(), ...(moduleId ? { moduleId } : {}) } });
  },

  check: (version, moduleId, questionId, option) =>
    apiRequest<CheckResult>("/api/training/check", { method: "POST", auth: true, body: { version, moduleId, questionId, option } }),

  submit: (version, answers) =>
    apiRequest<SubmitResult>("/api/training/submit", { method: "POST", auth: true, body: { version, answers, appVersion: appVersion() } }),
};

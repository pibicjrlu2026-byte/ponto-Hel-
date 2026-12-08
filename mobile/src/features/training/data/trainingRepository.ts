import { apiRequest } from "@/shared/api/client";
import { buildInfo } from "@/shared/config/buildInfo";
import type { Answers, SubmitResult, TrainingView } from "../domain/types";

export interface TrainingRepository {
  load(): Promise<TrainingView>;
  /** Registra início (sem módulo) ou fim de um módulo. */
  progress(version: number, moduleId?: string): Promise<void>;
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

  submit: (version, answers) =>
    apiRequest<SubmitResult>("/api/training/submit", { method: "POST", auth: true, body: { version, answers, appVersion: appVersion() } }),
};

import type { TrainingProtocolView } from "./getTrainingProtocol.js";
import type { PublishResult } from "./publishProtocolVersion.js";
import type { PersonTraining, PointTraining } from "./status.js";
import type { SubmitTrainingResult } from "./submitTraining.js";

/** Formato JSON da API: datas em ISO 8601. */
const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());

const trainingJson = (t: PointTraining | null) => t && { version: t.version, completedAt: iso(t.completedAt), score: t.score, dueAt: iso(t.dueAt) };

const personJson = (t: PersonTraining | null) => t && { version: t.version, completedAt: iso(t.completedAt), score: t.score };

export function trainingViewJson({ protocol, status }: TrainingProtocolView) {
  return {
    protocol: protocol && { ...protocol, publishedAt: iso(protocol.publishedAt) },
    status: status && {
      state: status.state,
      visibleOnMap: status.visibleOnMap,
      dueAt: iso(status.dueAt),
      completed: trainingJson(status.completed),
      mine: personJson(status.mine),
      role: status.role,
    },
  };
}

export const submitResultJson = (result: SubmitTrainingResult) => ({ ...result, training: trainingJson(result.training) });

export const publishResultJson = (result: PublishResult) => ({ ...result, publishedAt: iso(result.publishedAt) });

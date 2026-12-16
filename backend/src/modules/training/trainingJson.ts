import type { Completion } from "./completions.js";
import type { TrainingProtocolView } from "./getTrainingProtocol.js";
import type { PublishResult } from "./publishProtocolVersion.js";
import type { PublicProtocol } from "./protocol.js";
import type { PersonTraining, PointTraining } from "./status.js";
import type { SubmitTrainingResult } from "./submitTraining.js";

/** Formato JSON da API: datas em ISO 8601. */
const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());

const trainingJson = (t: PointTraining | null) => t && { version: t.version, completedAt: iso(t.completedAt), score: t.score, dueAt: iso(t.dueAt) };

const personJson = (t: PersonTraining | null) => t && { version: t.version, completedAt: iso(t.completedAt), score: t.score };

const protocolJson = ({ requestId: _requestId, ...p }: PublicProtocol) => ({ ...p, publishedAt: iso(p.publishedAt) });
const completionJson = (c: Completion) => ({ ...c, completedAt: iso(c.completedAt) });

export function trainingViewJson({ protocol, status, protocols, history }: TrainingProtocolView) {
  return {
    protocol: protocol && protocolJson(protocol),
    protocols: protocols.map((i) => ({ protocol: protocolJson(i.protocol), pending: i.pending, completed: i.completed && completionJson(i.completed) })),
    history: history.map(completionJson),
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

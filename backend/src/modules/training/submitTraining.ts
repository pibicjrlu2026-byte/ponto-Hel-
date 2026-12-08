import type { Clock } from "../../shared/clock.js";
import { parseAppVersion } from "./events.js";
import { grade, PASS_THRESHOLD_PERCENT, type Answers, type ModuleResult } from "./grading.js";
import type { PartnerTrainingRepository, ProtocolRepository, TrainingEventLog } from "./ports.js";
import { requireCurrentProtocol } from "./requireCurrentProtocol.js";
import type { PointTraining } from "./status.js";

export type SubmitTrainingInput = { uid: string; version: unknown; answers: Answers; appVersion?: unknown };
export type SubmitTrainingResult = {
  passed: boolean;
  score: number;
  threshold: number;
  modules: ModuleResult[];
  alreadyCompleted: boolean;
  training: PointTraining | null;
};

/** Corrige as respostas da versão atual. Aprovado: o ponto ganha o selo e volta (ou entra) no mapa. */
export class SubmitTraining {
  constructor(
    private readonly protocols: ProtocolRepository,
    private readonly partners: PartnerTrainingRepository,
    private readonly events: TrainingEventLog,
    private readonly clock: Clock,
  ) {}

  async execute(input: SubmitTrainingInput): Promise<SubmitTrainingResult> {
    const { protocol, partner } = await requireCurrentProtocol(this.protocols, this.partners, input.uid, input.version);
    if (partner.training?.version === protocol.version) {
      const { score } = partner.training;
      return { passed: true, score, threshold: PASS_THRESHOLD_PERCENT, modules: [], alreadyCompleted: true, training: partner.training };
    }

    const now = this.clock.now();
    const result = grade(protocol.modules, input.answers);
    const training: PointTraining | null = result.passed ? { version: protocol.version, completedAt: now, score: result.score, dueAt: null } : null;
    if (training) await this.partners.saveCompletion(input.uid, training);
    await this.events.append(input.uid, {
      type: result.passed ? "concluida" : "reprovada",
      version: protocol.version,
      at: now,
      actorUid: input.uid,
      metadata: { contentHash: protocol.contentHash, score: result.score, appVersion: parseAppVersion(input.appVersion) },
    });
    return { ...result, alreadyCompleted: false, training };
  }
}

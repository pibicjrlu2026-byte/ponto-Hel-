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

/**
 * Corrige as respostas da versão atual. A formação é por pessoa (dona ou equipe);
 * quem passa grava a própria conclusão e o ponto ganha o selo e volta (ou entra) no mapa.
 */
export class SubmitTraining {
  constructor(
    private readonly protocols: ProtocolRepository,
    private readonly partners: PartnerTrainingRepository,
    private readonly events: TrainingEventLog,
    private readonly clock: Clock,
  ) {}

  async execute(input: SubmitTrainingInput): Promise<SubmitTrainingResult> {
    const { protocol, trainee } = await requireCurrentProtocol(this.protocols, this.partners, input.uid, input.version);
    const pointUid = trainee.point.uid;
    if (trainee.personal?.version === protocol.version) {
      const done: PointTraining = { ...trainee.personal, dueAt: null };
      return { passed: true, score: done.score, threshold: PASS_THRESHOLD_PERCENT, modules: [], alreadyCompleted: true, training: done };
    }

    const now = this.clock.now();
    const result = grade(protocol.modules, input.answers);
    const training: PointTraining | null = result.passed ? { version: protocol.version, completedAt: now, score: result.score, dueAt: null } : null;
    if (training) await this.partners.saveCompletion(pointUid, input.uid, training);
    await this.events.append(pointUid, {
      type: result.passed ? "concluida" : "reprovada",
      version: protocol.version,
      at: now,
      actorUid: input.uid,
      metadata: { contentHash: protocol.contentHash, score: result.score, appVersion: parseAppVersion(input.appVersion) },
    });
    return { ...result, alreadyCompleted: false, training };
  }
}

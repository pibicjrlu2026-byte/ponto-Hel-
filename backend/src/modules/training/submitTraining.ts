import type { Clock } from "../../shared/clock.js";
import { expectedSeal, pendingProtocols, type Completion } from "./completions.js";
import { parseAppVersion } from "./events.js";
import { grade, PASS_THRESHOLD_PERCENT, type Answers, type ModuleResult } from "./grading.js";
import type { PartnerTrainingRepository, ProtocolRepository, TrainingEventLog } from "./ports.js";
import { requireCurrentProtocol, type ProtocolRef } from "./requireCurrentProtocol.js";
import type { PointTraining } from "./status.js";

export type SubmitTrainingInput = ProtocolRef & { answers: Answers; appVersion?: unknown };
export type SubmitTrainingResult = {
  passed: boolean;
  score: number;
  threshold: number;
  modules: ModuleResult[];
  alreadyCompleted: boolean;
  training: PointTraining | null;
  /** Nomes dos protocolos que ainda faltam para o ponto ficar em dia. */
  remaining: string[];
};

/**
 * Corrige as respostas da versão atual de um protocolo. A formação é da conta do
 * ponto (issue #182): passou, entra no histórico; sem mais nada pendente, o ponto
 * ganha o selo e volta (ou entra) no mapa. Reenviar a mesma versão não muda nada.
 */
export class SubmitTraining {
  constructor(
    private readonly protocols: Pick<ProtocolRepository, "current" | "published">,
    private readonly partners: Pick<PartnerTrainingRepository, "findTrainee" | "saveCompletion">,
    private readonly events: TrainingEventLog,
    private readonly clock: Clock,
  ) {}

  async execute(input: SubmitTrainingInput): Promise<SubmitTrainingResult> {
    const { protocol, trainee } = await requireCurrentProtocol(this.protocols, this.partners, input);
    const published = await this.protocols.published();
    const remaining = (completions: Completion[]) => pendingProtocols(published, completions).map((p) => p.name);
    const already = (done: Completion, completions: Completion[]): SubmitTrainingResult => ({
      passed: true, score: done.score, threshold: PASS_THRESHOLD_PERCENT, modules: [], alreadyCompleted: true, training: asTraining(done), remaining: remaining(completions),
    });
    const done = trainee.completions.find((c) => c.protocolId === protocol.id && c.version === protocol.version);
    if (done) return already(done, trainee.completions);

    const now = this.clock.now();
    const result = grade(protocol.modules, input.answers);
    const completion: Completion = { protocolId: protocol.id, name: protocol.name, version: protocol.version, completedAt: now, score: result.score };
    const completions = result.passed ? [...trainee.completions, completion] : trainee.completions;
    if (result.passed) {
      const saved = await this.partners.saveCompletion(input.uid, completion, expectedSeal(trainee.point.training, published, completions));
      // Dois envios ao mesmo tempo: vale o que entrou primeiro.
      if (!saved) return already(completion, completions);
    }
    await this.events.append(input.uid, {
      type: result.passed ? "concluida" : "reprovada",
      version: protocol.version,
      at: now,
      actorUid: input.uid,
      metadata: { contentHash: protocol.contentHash, protocolId: protocol.id, score: result.score, appVersion: parseAppVersion(input.appVersion) },
    });
    return { ...result, alreadyCompleted: false, training: result.passed ? asTraining(completion) : null, remaining: remaining(completions) };
  }
}

const asTraining = ({ version, completedAt, score }: Completion): PointTraining => ({ version, completedAt, score, dueAt: null });

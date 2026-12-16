import type { Clock } from "../../shared/clock.js";
import { parseAppVersion } from "./events.js";
import type { PartnerTrainingRepository, ProtocolRepository, TrainingEventLog } from "./ports.js";
import { requireCurrentProtocol, type ProtocolRef } from "./requireCurrentProtocol.js";
import { TrainingRejectedError } from "./trainingError.js";

export type ModuleProgressInput = ProtocolRef & { moduleId?: unknown; appVersion?: unknown };

/** Registra o início da formação (sem moduleId) ou a conclusão de um módulo. */
export class RecordModuleProgress {
  constructor(
    private readonly protocols: ProtocolRepository,
    private readonly partners: PartnerTrainingRepository,
    private readonly events: TrainingEventLog,
    private readonly clock: Clock,
  ) {}

  async execute(input: ModuleProgressInput): Promise<void> {
    const { protocol, trainee } = await requireCurrentProtocol(this.protocols, this.partners, input);
    const moduleId = input.moduleId;
    if (moduleId !== undefined && !protocol.modules.some((m) => m.id === moduleId)) throw new TrainingRejectedError("unknown_module");
    await this.events.append(trainee.point.uid, {
      type: moduleId === undefined ? "inicio" : "modulo_concluido",
      version: protocol.version,
      at: this.clock.now(),
      actorUid: input.uid,
      metadata: { contentHash: protocol.contentHash, protocolId: protocol.id, moduleId: moduleId as string | undefined, appVersion: parseAppVersion(input.appVersion) },
    });
  }
}

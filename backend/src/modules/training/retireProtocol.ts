import type { AdminDirectory } from "../account/ports.js";
import { MAIN_PROTOCOL_ID } from "./completions.js";
import type { PartnerTrainingRepository, ProtocolRepository } from "./ports.js";
import { TrainingRejectedError } from "./trainingError.js";
import type { TrainingSeal } from "./trainingSeal.js";

/** Tira do ar um protocolo adicional: ninguém mais precisa fazer, e o que foi concluído fica no histórico. */
export class RetireProtocol {
  constructor(
    private readonly staff: AdminDirectory,
    private readonly protocols: Pick<ProtocolRepository, "retire">,
    private readonly partners: Pick<PartnerTrainingRepository, "listSealed">,
    private readonly seal: Pick<TrainingSeal, "sync">,
  ) {}

  async execute(actorUid: string, protocolId: string): Promise<void> {
    if (!(await this.staff.isAdmin(actorUid))) throw new TrainingRejectedError("not_admin");
    if (protocolId === MAIN_PROTOCOL_ID) throw new TrainingRejectedError("default_protocol");
    await this.protocols.retire(protocolId);
    // Quem só devia este protocolo fica sem prazo (e volta ao mapa, se tinha saído).
    for (const p of await this.partners.listSealed()) if (p.training?.dueAt != null) await this.seal.sync(p.uid);
  }
}

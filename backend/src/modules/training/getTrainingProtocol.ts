import type { Clock } from "../../shared/clock.js";
import type { PartnerTrainingRepository, ProtocolRepository, TrainingEventLog } from "./ports.js";
import { withoutAnswers, type Protocol, type PublicProtocol } from "./protocol.js";
import { computeTrainingStatus, type PointTraining, type TrainingStatus } from "./status.js";

export type PartnerTrainingView = TrainingStatus & { completed: PointTraining | null };
export type TrainingProtocolView = { protocol: PublicProtocol | null; status: PartnerTrainingView | null };

/** Protocolo atual sem gabarito e, se quem pede tem um ponto, a situação da formação dele. */
export class GetTrainingProtocol {
  constructor(
    private readonly protocols: ProtocolRepository,
    private readonly partners: PartnerTrainingRepository,
    private readonly events: TrainingEventLog,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string): Promise<TrainingProtocolView> {
    const [protocol, partner] = await Promise.all([this.protocols.current(), this.partners.find(uid)]);
    if (!partner) return { protocol: protocol && withoutAnswers(protocol), status: null };
    const now = this.clock.now();
    const status = computeTrainingStatus(partner.training, protocol, now);
    if (status.state === "vencida" && protocol) await this.recordExpiredOnce(uid, protocol, now);
    return { protocol: protocol && withoutAnswers(protocol), status: { ...status, completed: partner.training } };
  }

  /** Marca, uma vez por versão, que o ponto saiu do mapa por prazo vencido. */
  private async recordExpiredOnce(uid: string, protocol: Protocol, now: number): Promise<void> {
    if (await this.events.has(uid, "vencida_lida", protocol.version)) return;
    await this.events.append(uid, { type: "vencida_lida", version: protocol.version, at: now, actorUid: uid, metadata: { contentHash: protocol.contentHash } });
  }
}

import type { Clock } from "../../shared/clock.js";
import type { PartnerTrainingRepository, ProtocolRepository, Trainee, TrainingEventLog } from "./ports.js";
import { withoutAnswers, type Protocol, type PublicProtocol } from "./protocol.js";
import { computeTrainingStatus, type PersonTraining, type PointTraining, type TrainingStatus } from "./status.js";

/** Situação do ponto (selo) e da pessoa que pede (mine): a formação vale por pessoa. */
export type PartnerTrainingView = TrainingStatus & { completed: PointTraining | null; mine: PersonTraining | null; role: Trainee["role"] };
export type TrainingProtocolView = { protocol: PublicProtocol | null; status: PartnerTrainingView | null };

/** Protocolo atual sem gabarito e, se quem pede é dona ou equipe de um ponto, a situação da formação. */
export class GetTrainingProtocol {
  constructor(
    private readonly protocols: ProtocolRepository,
    private readonly partners: PartnerTrainingRepository,
    private readonly events: TrainingEventLog,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string): Promise<TrainingProtocolView> {
    const [protocol, trainee] = await Promise.all([this.protocols.current(), this.partners.findTrainee(uid)]);
    if (!trainee) return { protocol: protocol && withoutAnswers(protocol), status: null };
    const now = this.clock.now();
    const { point } = trainee;
    const status = computeTrainingStatus(point.training, protocol, now);
    if (status.state === "vencida" && protocol) await this.recordExpiredOnce(point.uid, uid, protocol, now);
    return {
      protocol: protocol && withoutAnswers(protocol),
      status: { ...status, completed: point.training, mine: trainee.personal, role: trainee.role },
    };
  }

  /** Marca, uma vez por versão, que o ponto saiu do mapa por prazo vencido. */
  private async recordExpiredOnce(pointUid: string, actorUid: string, protocol: Protocol, now: number): Promise<void> {
    if (await this.events.has(pointUid, "vencida_lida", protocol.version)) return;
    await this.events.append(pointUid, { type: "vencida_lida", version: protocol.version, at: now, actorUid, metadata: { contentHash: protocol.contentHash } });
  }
}

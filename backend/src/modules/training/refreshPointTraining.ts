import type { PartnerTrainingRepository, ProtocolRepository } from "./ports.js";
import { pointTrainingFromPeople, type PointTraining } from "./status.js";

/** Recalcula o selo do ponto a partir de quem está nele hoje (ex.: depois de alguém sair da equipe). */
export class RefreshPointTraining {
  constructor(
    private readonly protocols: ProtocolRepository,
    private readonly partners: PartnerTrainingRepository,
  ) {}

  async execute(pointUid: string): Promise<PointTraining | null> {
    const [protocol, point, people] = await Promise.all([this.protocols.current(), this.partners.find(pointUid), this.partners.listPeople(pointUid)]);
    if (!point) return null;
    const training = pointTrainingFromPeople(people, protocol, point.training);
    await this.partners.replaceTraining(pointUid, training);
    return training;
  }
}

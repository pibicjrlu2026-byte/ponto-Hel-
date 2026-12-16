import { expectedSeal } from "./completions.js";
import type { PartnerTrainingRepository, ProtocolRepository, Trainee } from "./ports.js";
import type { PublicProtocol } from "./protocol.js";

/** Deixa o selo do ponto igual ao que as conclusões e os protocolos publicados dizem. Repetir não muda nada. */
export class TrainingSeal {
  constructor(
    private readonly protocols: Pick<ProtocolRepository, "published">,
    private readonly partners: Pick<PartnerTrainingRepository, "findTrainee" | "saveSeal">,
  ) {}

  /** null se a conta não é de ponto de acolhimento. */
  async sync(uid: string): Promise<{ trainee: Trainee | null; published: PublicProtocol[] }> {
    const [published, trainee] = await Promise.all([this.protocols.published(), this.partners.findTrainee(uid)]);
    if (!trainee) return { trainee, published };
    const { point } = trainee;
    const training = expectedSeal(point.training, published, trainee.completions);
    if (training && point.exists && JSON.stringify(training) !== JSON.stringify(point.training)) await this.partners.saveSeal(uid, training);
    return { trainee: { ...trainee, point: { ...point, training } }, published };
  }
}

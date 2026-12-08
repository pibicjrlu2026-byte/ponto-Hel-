import type { TeamRepository } from "./ports.js";
import { TeamRejectedError } from "./teamError.js";

/** Recalcula o selo do ponto depois que alguém sai da equipe. */
export interface PointTrainingRefresher {
  execute(pointUid: string): Promise<unknown>;
}

/**
 * A dona remove alguém da equipe, ou a pessoa sai sozinha. Passa pelo servidor
 * para recalcular o selo: ele exige ao menos uma pessoa do ponto com formação em dia.
 */
export class RemoveStaffMember {
  constructor(
    private readonly team: TeamRepository,
    private readonly refresher: PointTrainingRefresher,
  ) {}

  async execute(actorUid: string, staffUid: string): Promise<void> {
    const member = await this.team.member(staffUid);
    if (!member) throw new TeamRejectedError("not_found");
    if (actorUid !== member.pointUid && actorUid !== staffUid) throw new TeamRejectedError("forbidden");
    await this.team.remove(staffUid);
    await this.refresher.execute(member.pointUid);
  }
}

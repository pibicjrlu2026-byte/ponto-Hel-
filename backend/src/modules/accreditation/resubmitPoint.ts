import type { Clock } from "../../shared/clock.js";
import { AccreditationRejectedError } from "./accreditationError.js";
import type { AccreditationRepository } from "./ports.js";

/**
 * Ponto bloqueado corrige os dados e pede nova análise: volta para a fila da
 * equipe. Nunca libera nada sozinho (pendente também fica fora do mapa), e nos
 * outros status não muda nada.
 */
export class ResubmitPoint {
  constructor(
    private readonly points: Pick<AccreditationRepository, "statusOf" | "resubmit">,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string): Promise<{ resubmitted: boolean }> {
    const status = await this.points.statusOf(uid);
    if (!status) throw new AccreditationRejectedError("point_not_found");
    if (status !== "bloqueado") return { resubmitted: false };
    return { resubmitted: await this.points.resubmit(uid, this.clock.now()) };
  }
}

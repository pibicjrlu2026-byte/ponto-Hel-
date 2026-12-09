import type { Clock } from "../../shared/clock.js";
import { TRACKING_WINDOW_MS } from "../locations/ingestLocations.js";
import { safetyCodeAt, type SafetyCode } from "./code.js";
import type { PointSecrets, SafetyCodeAccess } from "./ports.js";

export type SafetyCodeRejection = "forbidden" | "not_approved";

export class SafetyCodeRejectedError extends Error {
  constructor(readonly reason: SafetyCodeRejection) {
    super(reason);
  }
}

/**
 * Código de segurança do ponto (issue #106). Só a dona do ponto, a equipe dele
 * (issue #150) e quem tem alerta aberto para ele (na mesma janela do trajeto) podem ver.
 */
export class GetSafetyCode {
  constructor(
    private readonly secrets: PointSecrets,
    private readonly access: SafetyCodeAccess,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string, pointId: string): Promise<SafetyCode> {
    const now = this.clock.now();
    if (uid === pointId || (await this.access.isStaffOf(uid, pointId))) {
      if (!(await this.access.isApprovedPoint(pointId))) throw new SafetyCodeRejectedError("not_approved");
    } else if (!(await this.access.hasOpenAlert(uid, pointId, now - TRACKING_WINDOW_MS))) {
      throw new SafetyCodeRejectedError("forbidden");
    }
    return safetyCodeAt(await this.secrets.secretFor(pointId), now);
  }
}

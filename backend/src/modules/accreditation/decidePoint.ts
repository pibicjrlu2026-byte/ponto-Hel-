import type { Clock } from "../../shared/clock.js";
import type { AdminDirectory, ProfileRepository } from "../account/ports.js";
import type { UserNotifier } from "../devices/notifyUser.js";
import type { TrainingSeal } from "../training/trainingSeal.js";
import { AccreditationRejectedError } from "./accreditationError.js";
import { allCriteriaMet } from "./criteria.js";
import type { DecisionInput, DecisionRecord } from "./decision.js";
import { decisionMessage } from "./notification.js";
import type { AccreditationRepository } from "./ports.js";

export type DecideResult = { record: DecisionRecord; notified: number };

/**
 * Aprova ou bloqueia um ponto (só a equipe). Aprovar exige todos os critérios;
 * bloquear exige o motivo. A decisão fica registrada e o estabelecimento é avisado.
 */
export class DecidePoint {
  constructor(
    private readonly admins: AdminDirectory,
    private readonly profiles: ProfileRepository,
    private readonly points: AccreditationRepository,
    private readonly training: Pick<TrainingSeal, "sync">,
    private readonly notifier: UserNotifier,
    private readonly clock: Clock,
  ) {}

  async execute(actorUid: string, input: DecisionInput): Promise<DecideResult> {
    if (!(await this.admins.isAdmin(actorUid))) throw new AccreditationRejectedError("not_admin");
    const previousStatus = await this.points.statusOf(input.pointId);
    if (!previousStatus) throw new AccreditationRejectedError("point_not_found");
    if (input.status === "liberado" && !allCriteriaMet(input.criteria)) throw new AccreditationRejectedError("missing_criteria");
    if (input.status === "bloqueado" && !input.reason) throw new AccreditationRejectedError("missing_reason");

    const admin = await this.profiles.get(actorUid);
    const record: DecisionRecord = { ...input, previousStatus, adminUid: actorUid, adminName: admin?.name ?? null, at: this.clock.now() };
    await this.points.saveDecision(record);
    // Formação feita antes do cadastro: o ponto ganha o selo agora. Se falhar, ganha ao abrir a formação.
    await this.training.sync(input.pointId).catch(() => null);
    // A decisão já está gravada; falha no push não desfaz nada.
    const delivery = await this.notifier.execute(input.pointId, decisionMessage(input.status)).catch(() => null);
    return { record, notified: delivery?.sent ?? 0 };
  }
}

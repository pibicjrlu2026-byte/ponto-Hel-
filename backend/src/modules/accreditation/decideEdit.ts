import type { Clock } from "../../shared/clock.js";
import type { AdminDirectory, ProfileRepository } from "../account/ports.js";
import type { UserNotifier } from "../devices/notifyUser.js";
import { AccreditationRejectedError } from "./accreditationError.js";
import { REASON_MAX_LENGTH } from "./decision.js";
import { editMessage } from "./notification.js";
import type { PointEditRepository } from "./ports.js";

/** A equipe aprova (vai para o mapa) ou recusa (o mapa fica como está) a edição de um ponto já aprovado. */
export class DecideEdit {
  constructor(
    private readonly admins: AdminDirectory,
    private readonly profiles: Pick<ProfileRepository, "get">,
    private readonly points: Pick<PointEditRepository, "decideEdit">,
    private readonly notifier: UserNotifier,
    private readonly clock: Clock,
  ) {}

  async execute(actorUid: string, body: unknown): Promise<void> {
    if (!(await this.admins.isAdmin(actorUid))) throw new AccreditationRejectedError("not_admin");
    const { pointId, approved, requestedAt, reason: raw } = (body ?? {}) as Record<string, unknown>;
    if (typeof pointId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(pointId) || typeof approved !== "boolean" || typeof requestedAt !== "number") throw new AccreditationRejectedError("invalid_decision");
    const reason = typeof raw === "string" ? raw.trim() : "";
    if (reason.length > REASON_MAX_LENGTH) throw new AccreditationRejectedError("invalid_decision");
    if (!approved && !reason) throw new AccreditationRejectedError("missing_edit_reason");
    const admin = await this.profiles.get(actorUid);
    const result = await this.points.decideEdit({ pointId, approved, requestedAt, reason: approved ? null : reason, adminUid: actorUid, adminName: admin?.name ?? null, at: this.clock.now() });
    if (result !== "done") throw new AccreditationRejectedError(result);
    // A decisão já está gravada; falha no push não desfaz nada.
    await this.notifier.execute(pointId, editMessage(approved)).catch(() => null);
  }
}

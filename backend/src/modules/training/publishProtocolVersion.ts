import type { Clock } from "../../shared/clock.js";
import type { AdminDirectory } from "../account/ports.js";
import type { UserNotifier } from "../devices/notifyUser.js";
import type { StaffDirectory } from "../team/ports.js";
import { protocolUpdatedMessage } from "./notification.js";
import type { PartnerPoint, PartnerTrainingRepository, ProtocolRepository, TrainingEventLog } from "./ports.js";
import { publish, type Protocol, type ProtocolDraft } from "./protocol.js";
import { DAY_MS } from "./status.js";
import { TrainingRejectedError } from "./trainingError.js";

export type PublishResult = { version: number; contentHash: string; publishedAt: number; pointsToUpdate: number; notified: number };

/**
 * Publica uma nova versão do protocolo (só a equipe). Quem concluiu uma versão
 * anterior ganha prazo para atualizar; a dona e a equipe do ponto são avisadas por push.
 */
export class PublishProtocolVersion {
  constructor(
    private readonly admins: AdminDirectory,
    private readonly protocols: ProtocolRepository,
    private readonly partners: PartnerTrainingRepository,
    private readonly events: TrainingEventLog,
    private readonly notifier: UserNotifier,
    private readonly staff: StaffDirectory,
    private readonly clock: Clock,
  ) {}

  async execute(actorUid: string, draft: ProtocolDraft): Promise<PublishResult> {
    if (!(await this.admins.isAdmin(actorUid))) throw new TrainingRejectedError("not_admin");
    const now = this.clock.now();
    const previous = await this.protocols.current();
    const protocol = publish(draft, (previous?.version ?? 0) + 1, now);
    await this.protocols.publish(protocol);

    const outdated = await this.partners.listCompletedBefore(protocol.version);
    let notified = 0;
    for (const partner of outdated) {
      if (await this.startGracePeriod(partner, protocol, actorUid, now)) notified++;
    }
    return { version: protocol.version, contentHash: protocol.contentHash, publishedAt: now, pointsToUpdate: outdated.length, notified };
  }

  /** Um prazo que já corria (de versão anterior) é mantido: publicar de novo não devolve ninguém ao mapa. */
  private async startGracePeriod(partner: PartnerPoint, protocol: Protocol, actorUid: string, now: number): Promise<boolean> {
    let dueAt = partner.training?.dueAt ?? null;
    if (dueAt === null) {
      dueAt = now + protocol.graceDays * DAY_MS;
      await this.partners.setDueAt(partner.uid, dueAt);
    }
    const base = { version: protocol.version, at: now, actorUid };
    await this.events.append(partner.uid, { ...base, type: "versao_publicada", metadata: { contentHash: protocol.contentHash, dueAt } });
    const message = protocolUpdatedMessage(protocol.version, dueAt, now);
    let sent = 0;
    for (const uid of [partner.uid, ...(await this.staff.staffOf(partner.uid))]) sent += (await this.notifier.execute(uid, message)).sent;
    await this.events.append(partner.uid, { ...base, type: "notificada", metadata: { contentHash: protocol.contentHash, dueAt, sent } });
    return sent > 0;
  }
}

import type { Clock } from "../../shared/clock.js";
import type { AdminDirectory } from "../account/ports.js";
import type { UserNotifier } from "../devices/notifyUser.js";
import { MAIN_PROTOCOL_ID, MAIN_PROTOCOL_NAME } from "./completions.js";
import { protocolUpdatedMessage } from "./notification.js";
import type { PartnerPoint, PartnerTrainingRepository, ProtocolRepository, TrainingEventLog } from "./ports.js";
import { publish, type Protocol, type ProtocolDraft } from "./protocol.js";
import { GRACE_MS } from "./status.js";
import { TrainingRejectedError } from "./trainingError.js";

export type PublishTarget = {
  protocolId?: string;
  name?: string;
  /** Chave do pedido: reenviar o mesmo pedido devolve a versão já publicada. */
  requestId?: string | null;
  /** Versão no ar que a pessoa viu (null: fora do ar). Se mudou, recusa em vez de publicar por cima. */
  expectedVersion?: number | null;
};
export type PublishResult = { version: number; contentHash: string; publishedAt: number; pointsToUpdate: number; notified: number };

/**
 * Publica um protocolo ou relança um que já está no ar (só a equipe). Cada
 * publicação é uma versão nova: os pontos com selo têm 48 h para concluir sem
 * sair do mapa e são avisados por push.
 */
export class PublishProtocolVersion {
  constructor(
    private readonly staff: AdminDirectory,
    private readonly protocols: ProtocolRepository,
    private readonly partners: Pick<PartnerTrainingRepository, "listSealed" | "startGrace">,
    private readonly events: TrainingEventLog,
    private readonly notifier: UserNotifier,
    private readonly clock: Clock,
  ) {}

  async execute(actorUid: string, draft: ProtocolDraft, target: PublishTarget = {}): Promise<PublishResult> {
    if (!(await this.staff.isAdmin(actorUid))) throw new TrainingRejectedError("not_admin");
    const { protocolId = MAIN_PROTOCOL_ID, requestId = null, expectedVersion } = target;
    const current = await this.protocols.current(protocolId);
    if (requestId && current?.requestId === requestId) return this.replay(current);
    if (expectedVersion !== undefined && expectedVersion !== (current?.version ?? null)) throw new TrainingRejectedError("version_conflict");

    const now = this.clock.now();
    const version = (current?.version ?? (await this.protocols.lastVersion(protocolId))) + 1;
    const protocol = publish(draft, { id: protocolId, name: target.name ?? current?.name ?? MAIN_PROTOCOL_NAME, version, publishedAt: now, requestId });
    if (!(await this.protocols.publish(protocol))) throw new TrainingRejectedError("version_conflict");

    const points = await this.partners.listSealed();
    const dueAt = now + GRACE_MS;
    await this.startGrace(points, dueAt);
    let notified = 0;
    for (const p of points) if (await this.notify(p.uid, protocol, p.training?.dueAt ?? dueAt, actorUid, now)) notified++;
    return { version, contentHash: protocol.contentHash, publishedAt: now, pointsToUpdate: points.length, notified };
  }

  /** O prazo de todos vem antes dos avisos. O que já corria fica: publicar de novo não devolve ninguém ao mapa. */
  private startGrace(points: PartnerPoint[], dueAt: number): Promise<void> {
    return this.partners.startGrace(points.filter((p) => p.training?.dueAt == null).map((p) => p.uid), dueAt);
  }

  /** Pedido repetido: a versão já está no ar e cada ponto corrige o próprio prazo ao abrir a formação. */
  private async replay(current: Protocol): Promise<PublishResult> {
    const { version, contentHash, publishedAt } = current;
    return { version, contentHash, publishedAt, pointsToUpdate: (await this.partners.listSealed()).length, notified: 0 };
  }

  private async notify(uid: string, protocol: Protocol, dueAt: number, actorUid: string, now: number): Promise<boolean> {
    const base = { version: protocol.version, at: now, actorUid };
    const metadata = { contentHash: protocol.contentHash, protocolId: protocol.id, dueAt };
    await this.events.append(uid, { ...base, type: "versao_publicada", metadata });
    // Falha no push de um ponto não impede o aviso dos outros.
    const sent = await this.notifier.execute(uid, protocolUpdatedMessage(protocol.version, dueAt, now)).then((r) => r.sent, () => 0);
    await this.events.append(uid, { ...base, type: "notificada", metadata: { ...metadata, sent } });
    return sent > 0;
  }
}

import type { Clock } from "../../shared/clock.js";
import { latestByProtocol, MAIN_PROTOCOL_ID, pendingProtocols, type Completion } from "./completions.js";
import type { Trainee, TrainingEventLog } from "./ports.js";
import type { PublicProtocol } from "./protocol.js";
import { computeTrainingStatus, type PointTraining, type TrainingStatus } from "./status.js";
import type { TrainingSeal } from "./trainingSeal.js";

/** Situação do ponto (selo) e da conta que pede (mine: a do protocolo principal). */
export type PartnerTrainingView = TrainingStatus & { completed: PointTraining | null; mine: Completion | null; role: Trainee["role"] };
/** Um protocolo no ar e se falta fazer. completed: a conclusão mais nova, que pode ser de versão anterior. */
export type ProtocolItem = { protocol: PublicProtocol; pending: boolean; completed: Completion | null };
export type TrainingProtocolView = {
  /** O principal, para os apps que só conhecem um protocolo. */
  protocol: PublicProtocol | null;
  status: PartnerTrainingView | null;
  protocols: ProtocolItem[];
  /** Tudo o que já foi concluído, do mais novo ao mais antigo. */
  history: Completion[];
};

/** Protocolos no ar, sem gabarito, e, se quem pede é a conta de um ponto, a situação da formação. */
export class GetTrainingProtocol {
  constructor(
    private readonly seal: Pick<TrainingSeal, "sync">,
    private readonly events: TrainingEventLog,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string): Promise<TrainingProtocolView> {
    const { trainee, published } = await this.seal.sync(uid);
    const protocol = published.find((p) => p.id === MAIN_PROTOCOL_ID) ?? null;
    const completions = trainee?.completions ?? [];
    const latest = latestByProtocol(completions);
    const pending = pendingProtocols(published, completions);
    const waiting = new Set(pending.map((p) => p.id));
    const protocols = published.map((p) => ({ protocol: p, pending: waiting.has(p.id), completed: latest.get(p.id) ?? null }));
    if (!trainee) return { protocol, status: null, protocols, history: [] };
    const now = this.clock.now();
    const { training } = trainee.point;
    const status = computeTrainingStatus(training, null, now);
    if (status.state === "vencida" && pending[0]) await this.recordExpiredOnce(uid, pending[0], now);
    return {
      protocol,
      status: { ...status, completed: training, mine: latest.get(MAIN_PROTOCOL_ID) ?? null, role: trainee.role },
      protocols,
      history: [...completions].sort((a, b) => b.completedAt - a.completedAt),
    };
  }

  /** Marca, uma vez por versão, que o ponto saiu do mapa por prazo vencido. */
  private async recordExpiredOnce(uid: string, protocol: PublicProtocol, now: number): Promise<void> {
    if (await this.events.has(uid, "vencida_lida", protocol.version)) return;
    await this.events.append(uid, { type: "vencida_lida", version: protocol.version, at: now, actorUid: uid, metadata: { contentHash: protocol.contentHash, protocolId: protocol.id } });
  }
}

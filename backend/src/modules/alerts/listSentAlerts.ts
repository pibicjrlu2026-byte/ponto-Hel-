import type { Clock } from "../../shared/clock.js";
import { groupSentAlerts, type SentRequest } from "./history.js";
import type { SentAlertHistory } from "./ports.js";

/**
 * Histórico de alertas da usuária (issue #185): os pedidos que ela enviou, com
 * o andamento e a avaliação do atendimento do ponto. O ponto continua sem
 * saber quem enviou: a ligação fica em alertSenders, lida só aqui no servidor.
 */
export class ListSentAlerts {
  constructor(
    private readonly history: SentAlertHistory,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string): Promise<SentRequest[]> {
    return groupSentAlerts(await this.history.sentAlerts(uid), this.clock.now());
  }
}

import type { RecipientType } from "./alert.js";

/** Alerta sem desfecho depois disso conta como encerrado (expirado). Igual às regras do Firestore. */
export const ALERT_EXPIRES_MS = 24 * 60 * 60_000;
/** Pedidos mais recentes mostrados no histórico. */
export const MAX_HISTORY_REQUESTS = 50;

/** Avaliação do atendimento do ponto (issue #185): alerts/{id}/ratings/sender. */
export type ServiceRating = { rating: number; comment: string | null };

/** Um alerta enviado pela pessoa, como o servidor leu. */
export type SentAlertRecord = {
  id: string;
  toType: RecipientType;
  toUid: string;
  status: string;
  createdAtMs: number | null;
  closedBySender: boolean;
  /** Cancelado por ela ("Estou em segurança" não é cancelamento). */
  cancelled?: boolean;
  outcomeType: string | null;
  rating: ServiceRating | null;
};

export type RequestState = "open" | "acknowledged" | "closed" | "expired";

/** O alerta que foi para o ponto, dentro de um pedido. */
export type SentPointAlert = {
  alertId: string;
  pointId: string;
  status: string;
  outcomeType: string | null;
  rating: ServiceRating | null;
  canRate: boolean;
};

/**
 * Um pedido de ajuda (uma chave) com todos os destinatários. Para os contatos
 * vai só a quantidade: o histórico não repete quem são.
 */
export type SentRequest = {
  key: string;
  createdAtMs: number | null;
  state: RequestState;
  cancelledBySender: boolean;
  contacts: number;
  point: SentPointAlert | null;
};

/** O ID do alerta é `${chave}_${destinatário}` (a chave também pode ter "_"). */
export function alertKeyOf(id: string, toUid: string): string {
  const suffix = `_${toUid}`;
  return toUid && id.endsWith(suffix) ? id.slice(0, -suffix.length) : id;
}

const expired = (r: Pick<SentAlertRecord, "createdAtMs">, now: number) => r.createdAtMs !== null && now - r.createdAtMs >= ALERT_EXPIRES_MS;

/** Encerrado: pelo ponto ou contato, cancelado por ela, ou expirado. */
export const isFinished = (r: Pick<SentAlertRecord, "status" | "createdAtMs">, now: number): boolean => r.status === "closed" || expired(r, now);

/** Só o atendimento do ponto é avaliado, uma vez, depois de encerrado. Pedido cancelado não teve atendimento. */
export const canRate = (r: SentAlertRecord, now: number): boolean => r.toType === "company" && !r.cancelled && r.rating === null && isFinished(r, now);

function stateOf(alerts: SentAlertRecord[], now: number): RequestState {
  if (alerts.every((a) => a.status === "closed")) return "closed";
  if (alerts.some((a) => expired(a, now))) return "expired";
  return alerts.some((a) => a.status === "acknowledged") ? "acknowledged" : "open";
}

function earliest(alerts: SentAlertRecord[]): number | null {
  const times = alerts.map((a) => a.createdAtMs).filter((t): t is number => t !== null);
  return times.length ? Math.min(...times) : null;
}

/** Junta os alertas por pedido, do mais novo para o mais antigo. */
export function groupSentAlerts(records: SentAlertRecord[], now: number): SentRequest[] {
  const byKey = new Map<string, SentAlertRecord[]>();
  for (const r of records) {
    const key = alertKeyOf(r.id, r.toUid);
    byKey.set(key, [...(byKey.get(key) ?? []), r]);
  }
  const requests = [...byKey].map(([key, alerts]): SentRequest => {
    const point = alerts.find((a) => a.toType === "company");
    return {
      key,
      createdAtMs: earliest(alerts),
      state: stateOf(alerts, now),
      cancelledBySender: alerts.some((a) => a.closedBySender),
      contacts: alerts.filter((a) => a.toType === "contact").length,
      point: point
        ? { alertId: point.id, pointId: point.toUid, status: point.status, outcomeType: point.outcomeType, rating: point.rating, canRate: canRate(point, now) }
        : null,
    };
  });
  return requests.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)).slice(0, MAX_HISTORY_REQUESTS);
}

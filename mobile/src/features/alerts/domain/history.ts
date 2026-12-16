import { OUTCOME_TYPES, type OutcomeType } from "./types";

/** Igual ao limite das regras do Firestore (alerts/{id}/ratings/sender). */
export const RATING_COMMENT_MAX = 500;

export type ServiceRating = { rating: number; comment: string | null };
export type RequestState = "open" | "acknowledged" | "closed" | "expired";

/** O alerta que foi para o ponto, dentro de um pedido (espelha GET /api/alerts?action=history). */
export type SentPointAlert = {
  alertId: string;
  pointId: string;
  /** Nome pela lista de pontos guardada no aparelho; null se não estiver lá. */
  pointName: string | null;
  status: string;
  outcomeType: string | null;
  rating: ServiceRating | null;
  canRate: boolean;
};

/** Um pedido de ajuda que ela enviou. Dos contatos, só a quantidade. */
export type SentRequest = {
  key: string;
  createdAtMs: number | null;
  state: RequestState;
  cancelledBySender: boolean;
  contacts: number;
  point: SentPointAlert | null;
};

/** Histórico dos pedidos enviados e avaliação do atendimento (issue #185). */
export interface AlertHistoryRepository {
  listSent(): Promise<SentRequest[]>;
  /** Uma avaliação por alerta, só depois de encerrado (as regras conferem). */
  rate(alertId: string, rating: number, comment: string): Promise<void>;
}

export const REQUEST_STATE_LABEL: Record<RequestState, string> = {
  open: "Enviado",
  acknowledged: "Em atendimento",
  closed: "Encerrado",
  expired: "Encerrado",
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Para quem foi o pedido, em texto curto: "Padaria e 2 contatos". */
export function requestRecipients(r: Pick<SentRequest, "contacts" | "point">): string {
  const parts = [
    ...(r.point ? [r.point.pointName ?? "Ponto de acolhimento"] : []),
    ...(r.contacts > 0 ? [plural(r.contacts, "contato", "contatos")] : []),
  ];
  return parts.join(" e ") || "Pedido de ajuda";
}

/** Como terminou: cancelado por ela, desfecho registrado pelo ponto ou sem desfecho. */
export function requestOutcome(r: Pick<SentRequest, "state" | "cancelledBySender" | "point">): string | null {
  if (r.cancelledBySender) return "Você cancelou o alerta.";
  const outcome = r.point?.outcomeType;
  if (outcome && outcome in OUTCOME_TYPES) return OUTCOME_TYPES[outcome as OutcomeType];
  return r.state === "expired" ? "Sem desfecho registrado." : null;
}

/** Nota de 1 a 5 obrigatória; comentário opcional até o limite. */
export function ratingProblem(rating: number | null, comment: string): string | null {
  if (rating === null || !Number.isInteger(rating) || rating < 1 || rating > 5) return "Escolha uma nota de 1 a 5.";
  return comment.trim().length > RATING_COMMENT_MAX ? `Comentário com até ${RATING_COMMENT_MAX} caracteres.` : null;
}

/** Depois de avaliar: a nota aparece no lugar do formulário. */
export function withRating(requests: SentRequest[], alertId: string, rating: ServiceRating): SentRequest[] {
  return requests.map((r) => (r.point?.alertId === alertId ? { ...r, point: { ...r.point, rating, canRate: false } } : r));
}

/** Toque numa sugestão ("Equipe discreta"): entra no comentário ou sai dele. */
export function toggleTag(comment: string, tag: string): string {
  const parts = comment.split(/\s*[.;]\s*/).map((t) => t.trim()).filter(Boolean);
  const next = parts.includes(tag) ? parts.filter((t) => t !== tag) : [...parts, tag];
  return next.join(". ");
}

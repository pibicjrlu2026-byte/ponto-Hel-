import type { Coordinates } from "@/shared/geo/geo";
import type { AlertTarget, IncomingAlert, OutcomeType } from "./types";

type RawAlert = Record<string, unknown> & { createdAt?: { toDate(): Date } | null; arrivedAt?: { toDate(): Date } | null };

const numberOrNull = (v: unknown) => (typeof v === "number" ? v : null);
const stringOrNull = (v: unknown) => (typeof v === "string" ? v : null);

/** Converte o documento do Firestore, tolerando campos ausentes. */
export function toIncomingAlert(id: string, a: RawAlert): IncomingAlert {
  return {
    id,
    // Alerta antigo para ponto ainda pode ter o nome; ele nunca é mostrado (issue #108).
    fromName: a.toType === "company" ? null : stringOrNull(a.fromName),
    toType: a.toType as IncomingAlert["toType"],
    toUid: String(a.toUid ?? ""),
    lat: numberOrNull(a.lat),
    lng: numberOrNull(a.lng),
    status: a.status as IncomingAlert["status"],
    outcome: stringOrNull(a.outcome),
    outcomeType: stringOrNull(a.outcomeType) as OutcomeType | null,
    closedBySender: a.closedBy === "sender",
    createdAt: a.createdAt?.toDate() ?? null,
    arrivedAt: a.arrivedAt?.toDate() ?? null,
  };
}

/** O estabelecimento vê um texto neutro; o contato de confiança vê o nome. */
export function alertTitle(a: Pick<IncomingAlert, "toType" | "fromName">): string {
  if (a.toType === "company") return "Pedido de ajuda no seu ponto";
  return a.fromName ? `${a.fromName} pediu ajuda` : "Pedido de ajuda";
}

export const newAlertAnnouncement = (a: Pick<IncomingAlert, "toType" | "fromName">) => `Novo alerta: ${alertTitle(a)}.`;

export function newestFirst(alerts: IncomingAlert[]): IncomingAlert[] {
  return [...alerts].sort((x, y) => (y.createdAt?.getTime() ?? 0) - (x.createdAt?.getTime() ?? 0));
}

/** Onde ela está; nunca num alerta encerrado (issue #146). */
export function alertLocation(a: IncomingAlert): Coordinates | null {
  if (a.status === "closed") return null;
  return a.lat != null && a.lng != null ? { latitude: a.lat, longitude: a.lng } : null;
}

/** Resumo do alerta encerrado; quando ela cancelou, não há desfecho do ponto. */
export function closedSummary(a: Pick<IncomingAlert, "closedBySender" | "outcomeType">, labels: Record<OutcomeType, string>): string | null {
  if (a.closedBySender) return "Ela encerrou o alerta (disse que está bem). A localização não é mais compartilhada.";
  return a.outcomeType ? labels[a.outcomeType] : null;
}

/** Um documento por destinatário; reenviar o mesmo pedido gera os mesmos IDs (issue #64). */
export const alertIdFor = (key: string, target: AlertTarget) => `${key}_${target.uid}`;

/** O ponto (destino do modo GPS ou o mais próximo) primeiro, depois os contatos de confiança. */
export function helpTargets(nearestPointId: string | null, contactUids: readonly string[]): AlertTarget[] {
  return [
    ...(nearestPointId ? [{ type: "company" as const, uid: nearestPointId }] : []),
    ...contactUids.map((uid) => ({ type: "contact" as const, uid })),
  ];
}

/**
 * Etapa do atendimento no ponto, na ordem do fluxo: chegou o alerta, o ponto
 * confirmou e acompanha a chegada, ela chegou e está sendo acolhida, encerrado.
 */
export type CaseStage = "novo" | "acompanhando" | "acolhendo" | "encerrado";
export function caseStage(a: Pick<IncomingAlert, "status" | "arrivedAt">): CaseStage {
  if (a.status === "closed") return "encerrado";
  if (a.status === "open") return "novo";
  return a.arrivedAt ? "acolhendo" : "acompanhando";
}

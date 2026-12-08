import type { Coordinates } from "@/shared/geo/geo";
import type { AlertTarget, IncomingAlert, OutcomeType } from "./types";

type RawAlert = Record<string, unknown> & { createdAt?: { toDate(): Date } | null };

const numberOrNull = (v: unknown) => (typeof v === "number" ? v : null);
const stringOrNull = (v: unknown) => (typeof v === "string" ? v : null);

/** Converte o documento do Firestore, tolerando campos ausentes. */
export function toIncomingAlert(id: string, a: RawAlert): IncomingAlert {
  return {
    id,
    fromName: String(a.fromName),
    toType: a.toType as IncomingAlert["toType"],
    lat: numberOrNull(a.lat),
    lng: numberOrNull(a.lng),
    status: a.status as IncomingAlert["status"],
    outcome: stringOrNull(a.outcome),
    outcomeType: stringOrNull(a.outcomeType) as OutcomeType | null,
    createdAt: a.createdAt?.toDate() ?? null,
  };
}

export function newestFirst(alerts: IncomingAlert[]): IncomingAlert[] {
  return [...alerts].sort((x, y) => (y.createdAt?.getTime() ?? 0) - (x.createdAt?.getTime() ?? 0));
}

export function alertLocation(a: IncomingAlert): Coordinates | null {
  return a.lat != null && a.lng != null ? { latitude: a.lat, longitude: a.lng } : null;
}

/** Um documento por destinatário; reenviar o mesmo pedido gera os mesmos IDs (issue #64). */
export const alertIdFor = (key: string, target: AlertTarget) => `${key}_${target.uid}`;

/** Ponto mais próximo primeiro, depois os contatos de confiança. */
export function helpTargets(nearestPointId: string | null, contactUids: readonly string[]): AlertTarget[] {
  return [
    ...(nearestPointId ? [{ type: "company" as const, uid: nearestPointId }] : []),
    ...contactUids.map((uid) => ({ type: "contact" as const, uid })),
  ];
}

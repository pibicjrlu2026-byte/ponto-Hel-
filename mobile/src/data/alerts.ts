import { collection, doc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where, type Timestamp } from "firebase/firestore";
import type { Coordinates } from "@/domain/geo";
import { getFirebase } from "@/data/firebase";

import type { AlertStatus, OutcomeType } from "@/domain/models";

export type { AlertStatus };

export type IncomingAlert = {
  id: string;
  fromName: string;
  toType: "company" | "contact";
  lat: number | null;
  lng: number | null;
  status: AlertStatus;
  outcome: string | null;
  outcomeType: OutcomeType | null;
  createdAt: Date | null;
};

export type AlertTarget = { type: "company" | "contact"; uid: string };

/**
 * Grava um alerta por destinatário no banco, onde só quem recebe consegue ler
 * (issues #39, #40, #46 e #47). O ID vem de quem chama e serve de chave de
 * idempotência: reenviar o mesmo alerta não cria outro (issue #64).
 */
export async function sendAlerts(params: {
  fromUid: string;
  fromName: string;
  targets: AlertTarget[];
  coords: Coordinates | null;
  newId: () => string;
}): Promise<{ sent: number; failed: number }> {
  const { db } = getFirebase();
  const results = await Promise.allSettled(
    params.targets.map((t) =>
      setDoc(doc(db, "alerts", params.newId()), {
        fromUid: params.fromUid,
        fromName: params.fromName,
        toType: t.type,
        toUid: t.uid,
        status: "open",
        createdAt: serverTimestamp(),
        ...(params.coords ? { lat: params.coords.latitude, lng: params.coords.longitude } : {}),
      }),
    ),
  );
  const sent = results.filter((r) => r.status === "fulfilled").length;
  return { sent, failed: results.length - sent };
}

/** Alertas recebidos em tempo real, mais recentes primeiro. */
export function watchIncomingAlerts(uid: string, onChange: (alerts: IncomingAlert[]) => void, onError: (e: Error) => void) {
  const q = query(collection(getFirebase().db, "alerts"), where("toUid", "==", uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const a = d.data();
        return {
          id: d.id,
          fromName: String(a.fromName),
          toType: a.toType,
          lat: typeof a.lat === "number" ? a.lat : null,
          lng: typeof a.lng === "number" ? a.lng : null,
          status: a.status,
          outcome: typeof a.outcome === "string" ? a.outcome : null,
          outcomeType: typeof a.outcomeType === "string" ? a.outcomeType : null,
          createdAt: (a.createdAt as Timestamp | null)?.toDate() ?? null,
        } as IncomingAlert;
      });
      list.sort((x, y) => (y.createdAt?.getTime() ?? 0) - (x.createdAt?.getTime() ?? 0));
      onChange(list);
    },
    onError,
  );
}

export async function acknowledgeAlert(id: string): Promise<void> {
  await updateDoc(doc(getFirebase().db, "alerts", id), { status: "acknowledged" });
}

/** Encerra o atendimento com o tipo de desfecho (obrigatório) e observações. */
export async function closeAlert(id: string, outcomeType: OutcomeType, notes: string): Promise<void> {
  const text = notes.trim().slice(0, 500);
  await updateDoc(doc(getFirebase().db, "alerts", id), {
    status: "closed",
    outcomeType,
    ...(text ? { outcome: text } : {}),
    closedAt: serverTimestamp(),
  });
}

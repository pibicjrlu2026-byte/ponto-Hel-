import { collection, doc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where, type WithFieldValue } from "firebase/firestore";
import { getFirebase } from "@/shared/firebase/client";
import type { Coordinates } from "@/shared/geo/geo";
import { trimmedOrNull } from "@/shared/validation/text";
import { alertIdFor, newestFirst, toIncomingAlert } from "../domain/incomingAlert";
import { OUTCOME_NOTES_MAX, type AlertDoc, type AlertTarget, type IncomingAlert, type OutcomeType, type SendResult } from "../domain/types";

export type DirectAlert = { key: string; fromUid: string; fromName: string; targets: AlertTarget[]; coords: Coordinates | null };

export interface AlertsRepository {
  /** Grava um alerta por destinatário; só quem recebe consegue ler (issues #39, #40, #46 e #47). */
  send(alert: DirectAlert): Promise<SendResult>;
  watchIncoming(uid: string, onChange: (alerts: IncomingAlert[]) => void, onError: () => void): () => void;
  acknowledge(id: string): Promise<void>;
  /** Encerra o atendimento com o tipo de desfecho (obrigatório) e observações. */
  close(id: string, outcomeType: OutcomeType, notes: string): Promise<void>;
}

const alertRef = (id: string) => doc(getFirebase().db, "alerts", id);

export const firestoreAlertsRepository: AlertsRepository = {
  async send({ key, fromUid, fromName, targets, coords }) {
    const results = await Promise.allSettled(
      targets.map((t) => {
        const data: WithFieldValue<AlertDoc> = {
          fromUid,
          fromName,
          toType: t.type,
          toUid: t.uid,
          status: "open",
          createdAt: serverTimestamp(),
          ...(coords ? { lat: coords.latitude, lng: coords.longitude } : {}),
        };
        return setDoc(alertRef(alertIdFor(key, t)), data);
      }),
    );
    const sent = results.filter((r) => r.status === "fulfilled").length;
    return { sent, failed: results.length - sent };
  },

  watchIncoming(uid, onChange, onError) {
    const q = query(collection(getFirebase().db, "alerts"), where("toUid", "==", uid));
    return onSnapshot(q, (snap) => onChange(newestFirst(snap.docs.map((d) => toIncomingAlert(d.id, d.data())))), onError);
  },

  async acknowledge(id) {
    await updateDoc(alertRef(id), { status: "acknowledged" });
  },

  async close(id, outcomeType, notes) {
    const outcome = trimmedOrNull(notes, OUTCOME_NOTES_MAX);
    await updateDoc(alertRef(id), {
      status: "closed",
      outcomeType,
      ...(outcome ? { outcome } : {}),
      closedAt: serverTimestamp(),
    });
  },
};

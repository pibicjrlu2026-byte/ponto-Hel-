import { collection, doc, getDoc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where, type Timestamp, type WithFieldValue } from "firebase/firestore";
import { getFirebase } from "@/shared/firebase/client";
import type { Coordinates } from "@/shared/geo/geo";
import { trimmedOrNull } from "@/shared/validation/text";
import { alertIdFor, newestFirst, toIncomingAlert } from "../domain/incomingAlert";
import { OUTCOME_NOTES_MAX, type AlertDoc, type AlertTarget, type IncomingAlert, type OutcomeType, type SendResult } from "../domain/types";

export type DirectAlert = { key: string; fromUid: string; fromName: string; targets: AlertTarget[]; coords: Coordinates | null };

/** Última leitura do trajeto (alerts/{id}/locations), gravada pela API. */
export type TrailFix = { coords: Coordinates; recordedAt: number };

export interface AlertsRepository {
  /** Grava um alerta por destinatário; só quem recebe consegue ler (issues #39, #40, #46 e #47). */
  send(alert: DirectAlert): Promise<SendResult>;
  watchIncoming(uid: string, onChange: (alerts: IncomingAlert[]) => void, onError: () => void): () => void;
  /** Alertas do ponto em que a pessoa trabalha (equipe, issue #111). */
  watchPoint(pointUid: string, onChange: (alerts: IncomingAlert[]) => void, onError: () => void): () => void;
  acknowledge(id: string): Promise<void>;
  /** Encerra o atendimento com o tipo de desfecho (obrigatório) e observações. */
  close(id: string, outcomeType: OutcomeType, notes: string): Promise<void>;
  /** Acompanha o último lote do trajeto da vítima (issue #107). */
  watchLatestFix(alertId: string, onChange: (fix: TrailFix | null) => void, onError: () => void): () => void;
  /** Coordenadas do próprio ponto (points/{uid}). */
  pointLocation(pointId: string): Promise<Coordinates | null>;
}

const alertRef = (id: string) => doc(getFirebase().db, "alerts", id);

export const firestoreAlertsRepository: AlertsRepository = {
  async send({ key, fromUid, fromName, targets, coords }) {
    const results = await Promise.allSettled(
      targets.map((t) => {
        const data: WithFieldValue<AlertDoc> = {
          fromUid,
          // O nome vai só para contatos (issue #108).
          ...(t.type === "contact" ? { fromName } : {}),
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

  watchPoint(pointUid, onChange, onError) {
    // As regras exigem os dois filtros: a equipe só lê alertas do tipo ponto.
    const q = query(collection(getFirebase().db, "alerts"), where("toUid", "==", pointUid), where("toType", "==", "company"));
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

  watchLatestFix(alertId, onChange, onError) {
    const q = query(collection(getFirebase().db, "alerts", alertId, "locations"), orderBy("recordedAt", "desc"), limit(1));
    return onSnapshot(
      q,
      (snap) => {
        const d = snap.docs[0]?.data() as { lat?: unknown; lng?: unknown; recordedAt?: Timestamp } | undefined;
        const ok = d && typeof d.lat === "number" && typeof d.lng === "number";
        onChange(ok ? { coords: { latitude: d.lat as number, longitude: d.lng as number }, recordedAt: d.recordedAt?.toMillis() ?? Date.now() } : null);
      },
      onError,
    );
  },

  async pointLocation(pointId) {
    const snap = await getDoc(doc(getFirebase().db, "points", pointId));
    const d = snap.data();
    return d && typeof d.lat === "number" && typeof d.lng === "number" ? { latitude: d.lat, longitude: d.lng } : null;
  },
};

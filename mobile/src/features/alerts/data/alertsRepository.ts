import { collection, deleteField, doc, getDoc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, type Timestamp, type WithFieldValue } from "firebase/firestore";
import { getFirebase } from "@/shared/firebase/client";
import type { Coordinates } from "@/shared/geo/geo";
import { trimmedOrNull } from "@/shared/validation/text";
import type { PointAlertStatus } from "../domain/activeHelp";
import { alertIdFor, newestFirst, toIncomingAlert } from "../domain/incomingAlert";
import { OUTCOME_NOTES_MAX, type AlertDoc, type AlertTarget, type IncomingAlert, type OutcomeType, type SendResult } from "../domain/types";

export type DirectAlert = { key: string; fromUid: string; fromName: string; targets: AlertTarget[]; coords: Coordinates | null };

/** Última leitura do trajeto (alerts/{id}/locations), gravada pela API. */
export type TrailFix = { coords: Coordinates; recordedAt: number };

export interface AlertsRepository {
  /** Grava um alerta por destinatário; só quem recebe consegue ler (issues #39, #40, #46 e #47). */
  send(alert: DirectAlert): Promise<SendResult>;
  /** Ela encerra os próprios alertas e tira a posição deles (issue #146). sent = quantos encerrou. */
  cancelOwn(alertIds: string[]): Promise<SendResult>;
  watchIncoming(uid: string, onChange: (alerts: IncomingAlert[]) => void, onError: () => void): () => void;
  acknowledge(id: string): Promise<void>;
  /** Quem pediu acompanha o próprio alerta: o ponto confirmou, ela chegou ou foi encerrado. */
  watchStatus(alertId: string, onChange: (status: PointAlertStatus) => void): () => void;
  /** O ponto registra que ela chegou (uma vez, hora do servidor). */
  markArrived(id: string): Promise<void>;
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
    const { db } = getFirebase();
    const results = await Promise.allSettled(
      targets.map((t) => {
        const id = alertIdFor(key, t);
        const base = {
          toType: t.type,
          toUid: t.uid,
          status: "open" as const,
          createdAt: serverTimestamp(),
          ...(coords ? { lat: coords.latitude, lng: coords.longitude } : {}),
        };
        if (t.type === "contact") {
          // O contato de confiança recebe o nome (issue #108).
          const data: WithFieldValue<AlertDoc> = { ...base, fromUid, fromName };
          return setDoc(alertRef(id), data);
        }
        // O ponto não recebe nome nem uid; quem enviou fica em alertSenders, no mesmo lote (issue #149).
        const batch = writeBatch(db);
        const data: WithFieldValue<AlertDoc> = base;
        batch.set(alertRef(id), data);
        batch.set(doc(db, "alertSenders", id), { fromUid, toType: t.type, createdAt: serverTimestamp() });
        return batch.commit();
      }),
    );
    const sent = results.filter((r) => r.status === "fulfilled").length;
    return { sent, failed: results.length - sent };
  },

  async cancelOwn(alertIds) {
    const results = await Promise.allSettled(
      alertIds.map((id) =>
        updateDoc(alertRef(id), {
          status: "closed",
          closedBy: "sender",
          closedAt: serverTimestamp(),
          lat: deleteField(),
          lng: deleteField(),
          locationAt: deleteField(),
        }),
      ),
    );
    const sent = results.filter((r) => r.status === "fulfilled").length;
    return { sent, failed: results.length - sent };
  },

  watchIncoming(uid, onChange, onError) {
    const q = query(collection(getFirebase().db, "alerts"), where("toUid", "==", uid));
    return onSnapshot(q, (snap) => onChange(newestFirst(snap.docs.map((d) => toIncomingAlert(d.id, d.data())))), onError);
  },

  async acknowledge(id) {
    // A hora do servidor alimenta o indicador "tempo até atendimento" (issue #116).
    await updateDoc(alertRef(id), { status: "acknowledged", acknowledgedAt: serverTimestamp() });
  },

  watchStatus(alertId, onChange) {
    return onSnapshot(
      alertRef(alertId),
      (snap) => {
        const status = snap.data()?.status as unknown;
        if (status === "open" || status === "acknowledged" || status === "closed") onChange({ status, arrived: Boolean(snap.data()?.arrivedAt) });
      },
      // Sem acesso ou sem rede: o cartão continua com o que já sabia.
      () => undefined,
    );
  },

  async markArrived(id) {
    await updateDoc(alertRef(id), { arrivedAt: serverTimestamp() });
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

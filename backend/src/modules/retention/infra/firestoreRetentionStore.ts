import { FieldValue, Timestamp, type DocumentSnapshot, type Firestore } from "firebase-admin/firestore";
import { POINT_DRAFTS } from "../../pointRegistry/infra/firestoreDraftStore.js";
import { CANCELLATIONS } from "../../alerts/infra/firestoreCancellationStore.js";
import { deleteTrack, SENDERS } from "../../alerts/infra/sentAlerts.js";
import type { RetentionStore } from "../ports.js";
import type { AlertRecord, AnonymizedAlert } from "../retention.js";

/** Limite de operações de um lote do Firestore é 500; fica abaixo. */
const DELETE_BATCH = 400;

const millis = (v: unknown): number | null => (v instanceof Timestamp ? v.toMillis() : null);
const text = (v: unknown): string | null => (typeof v === "string" ? v : null);

export class FirestoreRetentionStore implements RetentionStore {
  constructor(private readonly db: Firestore) {}

  async alertsCreatedBefore(cutoffMs: number, limit: number): Promise<AlertRecord[]> {
    // Alerta anonimizado não tem createdAt, então não volta nesta consulta.
    const snap = await this.db.collection("alerts").where("createdAt", "<", Timestamp.fromMillis(cutoffMs)).limit(limit).get();
    return snap.docs.map((d) => toAlertRecord(d));
  }

  async replaceWithSummary(alertId: string, summary: AnonymizedAlert): Promise<number> {
    // Primeiro o trajeto: se cair no meio, o alerta continua com createdAt e volta amanhã.
    const deleted = await deleteTrack(this.db, alertId);
    // set() sem merge: todo campo pessoal some do documento. Some também quem enviou (issue #149).
    await this.db.doc(`alerts/${alertId}`).set({ ...summary, anonymizedAt: FieldValue.serverTimestamp() });
    await this.db.doc(`${SENDERS}/${alertId}`).delete();
    return deleted;
  }

  async lastLocationsUpdatedBefore(cutoffMs: number, limit: number): Promise<string[]> {
    // Consulta de grupo: precisa do índice de users/*/private.updatedAt (mobile/firebase/firestore.indexes.json).
    const snap = await this.db.collectionGroup("private").where("updatedAt", "<", Timestamp.fromMillis(cutoffMs)).limit(limit).get();
    return snap.docs.filter((d) => d.id === "location").map((d) => d.ref.path.split("/")[1]!);
  }

  async deleteLastLocation(uid: string): Promise<void> {
    await this.db.doc(`users/${uid}/private/location`).delete();
  }

  async notificationsCreatedBefore(cutoffMs: number, limit: number): Promise<string[]> {
    const snap = await this.db.collection("notifications").where("createdAt", "<", Timestamp.fromMillis(cutoffMs)).limit(limit).get();
    return snap.docs.map((d) => d.id);
  }

  async deleteNotifications(ids: string[]): Promise<void> {
    await this.deleteAll("notifications", ids);
  }

  async invitesExpiredBefore(cutoffMs: number, limit: number): Promise<string[]> {
    const snap = await this.db.collection("invites").where("expiresAt", "<", Timestamp.fromMillis(cutoffMs)).limit(limit).get();
    return snap.docs.map((d) => d.id);
  }

  async deleteInvites(codes: string[]): Promise<void> {
    await this.deleteAll("invites", codes);
  }

  async researcherCodesExpiredBefore(cutoffMs: number, limit: number): Promise<string[]> {
    const snap = await this.db.collection("researcherCodes").where("expiresAt", "<", Timestamp.fromMillis(cutoffMs)).limit(limit).get();
    return snap.docs.map((d) => d.id);
  }

  async deleteResearcherCodes(ids: string[]): Promise<void> {
    await this.deleteAll("researcherCodes", ids);
  }

  async adminInvitesExpiredBefore(cutoffMs: number, limit: number): Promise<string[]> {
    const snap = await this.db.collection("adminInvitations").where("expiresAt", "<", Timestamp.fromMillis(cutoffMs)).limit(limit).get();
    return snap.docs.map((d) => d.id);
  }

  async deleteAdminInvites(ids: string[]): Promise<void> {
    await this.deleteAll("adminInvitations", ids);
  }

  async cancellationsExpiredBefore(cutoffMs: number, limit: number): Promise<string[]> {
    const snap = await this.db.collection(CANCELLATIONS).where("expireAt", "<", Timestamp.fromMillis(cutoffMs)).limit(limit).get();
    return snap.docs.map((d) => d.id);
  }

  async deleteCancellations(ids: string[]): Promise<void> {
    await this.deleteAll(CANCELLATIONS, ids);
  }

  async pointDraftsExpiredBefore(cutoffMs: number, limit: number): Promise<string[]> {
    const snap = await this.db.collection(POINT_DRAFTS).where("expireAt", "<", Timestamp.fromMillis(cutoffMs)).limit(limit).get();
    return snap.docs.map((d) => d.id);
  }

  async deletePointDrafts(ids: string[]): Promise<void> {
    await this.deleteAll(POINT_DRAFTS, ids);
  }

  private async deleteAll(collection: string, ids: string[]): Promise<void> {
    for (let i = 0; i < ids.length; i += DELETE_BATCH) {
      const batch = this.db.batch();
      for (const id of ids.slice(i, i + DELETE_BATCH)) batch.delete(this.db.doc(`${collection}/${id}`));
      await batch.commit();
    }
  }
}

export function toAlertRecord(d: DocumentSnapshot): AlertRecord {
  return {
    id: d.id,
    createdAt: millis(d.get("createdAt")) ?? 0,
    toType: text(d.get("toType")),
    toUid: text(d.get("toUid")),
    status: text(d.get("status")),
    outcomeType: text(d.get("outcomeType")),
    closedAt: millis(d.get("closedAt")),
  };
}

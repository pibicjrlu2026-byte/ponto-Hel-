import type { Firestore, QuerySnapshot } from "firebase-admin/firestore";
import { sentAlertDocs } from "../../alerts/infra/sentAlerts.js";
import { FirestoreRetentionStore, toAlertRecord } from "../../retention/infra/firestoreRetentionStore.js";
import type { AlertRecord, AnonymizedAlert } from "../../retention/retention.js";
import type { PersonalDataStore } from "../ports.js";

/** Teto de documentos lidos por coleção; uma conta comum fica muito abaixo disso. */
const MAX_DOCS = 500;

export class FirestorePersonalDataStore implements PersonalDataStore {
  private readonly retention: FirestoreRetentionStore;

  constructor(private readonly db: Firestore) {
    this.retention = new FirestoreRetentionStore(db);
  }

  async sentAlerts(uid: string): Promise<AlertRecord[]> {
    return (await sentAlertDocs(this.db, uid)).filter((d) => d.get("anonymized") !== true).map((d) => toAlertRecord(d));
  }

  async anonymizeAlert(alertId: string, summary: AnonymizedAlert): Promise<void> {
    await this.retention.replaceWithSummary(alertId, summary);
  }

  async deleteLastLocation(uid: string): Promise<void> {
    await this.retention.deleteLastLocation(uid);
  }

  async deleteContacts(uid: string): Promise<number> {
    return this.deleteDocs(await this.db.collection(`users/${uid}/contacts`).limit(MAX_DOCS).get());
  }

  async deleteInvitesFrom(uid: string): Promise<number> {
    return this.deleteDocs(await this.db.collection("invites").where("fromUid", "==", uid).limit(MAX_DOCS).get());
  }

  async deleteDevices(uid: string): Promise<number> {
    return this.deleteDocs(await this.db.collection(`users/${uid}/devices`).limit(MAX_DOCS).get());
  }

  async deleteProfile(uid: string): Promise<void> {
    await this.deleteDocs(await this.db.collection(`users/${uid}/private`).limit(MAX_DOCS).get());
    await this.db.doc(`researcherRequests/${uid}`).delete();
    await this.db.doc(`users/${uid}`).delete();
  }

  private async deleteDocs(snap: Pick<QuerySnapshot, "docs">): Promise<number> {
    if (snap.docs.length === 0) return 0;
    const batch = this.db.batch();
    for (const d of snap.docs) batch.delete(d.ref);
    await batch.commit();
    return snap.docs.length;
  }
}

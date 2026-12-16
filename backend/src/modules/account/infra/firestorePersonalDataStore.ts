import { FieldValue, type Firestore, type QuerySnapshot } from "firebase-admin/firestore";
import { RATING_DOC } from "../../alerts/infra/firestoreAlertRepository.js";
import { CANCELLATIONS } from "../../alerts/infra/firestoreCancellationStore.js";
import { FIRST_ACCESS } from "../../pointAccess/infra/firestorePointAccessStore.js";
import { POINT_DRAFTS } from "../../pointRegistry/infra/firestoreDraftStore.js";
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

  /**
   * Antes do resumo, sai o comentário da avaliação do atendimento (issue #185):
   * é texto livre dela. A nota fica, sem nada que a identifique.
   */
  async anonymizeAlert(alertId: string, summary: AnonymizedAlert): Promise<void> {
    const rating = this.db.doc(`alerts/${alertId}/${RATING_DOC}`);
    if ((await rating.get()).get("comment") !== undefined) await rating.update({ comment: FieldValue.delete() });
    await this.retention.replaceWithSummary(alertId, summary);
  }

  async deleteLastLocation(uid: string): Promise<void> {
    await this.retention.deleteLastLocation(uid);
  }

  async releaseCancellations(uid: string): Promise<void> {
    const snap = await this.db.collection(CANCELLATIONS).where("fromUid", "==", uid).limit(MAX_DOCS).get();
    const justified = snap.docs.filter((d) => typeof d.get("justification") === "string");
    await this.deleteDocs({ docs: justified });
    for (const d of snap.docs) if (!justified.includes(d)) await d.ref.update({ fromUid: null });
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
    await this.db.doc(`${FIRST_ACCESS}/${uid}`).delete();
    await this.deleteDocs(await this.db.collection(POINT_DRAFTS).where("createdBy", "==", uid).limit(MAX_DOCS).get());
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

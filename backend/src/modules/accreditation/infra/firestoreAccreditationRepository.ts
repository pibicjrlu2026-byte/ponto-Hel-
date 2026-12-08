import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { DecisionRecord, PointStatus } from "../decision.js";
import type { AccreditationRepository } from "../ports.js";

const STATUSES: readonly string[] = ["pending", "liberado", "bloqueado"];

/** points/{uid}.status e points/{uid}/decisions/{autoId} (só inclusão, escrito pelo servidor). */
export class FirestoreAccreditationRepository implements AccreditationRepository {
  constructor(private readonly db: Firestore) {}

  async statusOf(pointId: string): Promise<PointStatus | null> {
    const doc = await this.db.doc(`points/${pointId}`).get();
    if (!doc.exists) return null;
    const status = doc.get("status");
    return STATUSES.includes(status) ? (status as PointStatus) : "pending";
  }

  async saveDecision(record: DecisionRecord): Promise<void> {
    const { pointId, at, ...fields } = record;
    const batch = this.db.batch();
    batch.update(this.db.doc(`points/${pointId}`), { status: record.status });
    batch.create(this.db.collection(`points/${pointId}/decisions`).doc(), { ...fields, at: Timestamp.fromMillis(at) });
    await batch.commit();
  }
}

import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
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

  async resubmit(pointId: string, at: number): Promise<boolean> {
    const ref = this.db.doc(`points/${pointId}`);
    return this.db.runTransaction(async (tx) => {
      const current = await tx.get(ref);
      if (current.get("status") !== "bloqueado") return false;
      tx.update(ref, { status: "pending", resubmittedAt: Timestamp.fromMillis(at) });
      return true;
    });
  }

  async saveDecision(record: DecisionRecord): Promise<void> {
    const { pointId, at, ...fields } = record;
    const point = this.db.doc(`points/${pointId}`);
    const [current, trainee] = await Promise.all([point.get(), this.db.doc(`points/${pointId}/trainees/${pointId}`).get()]);
    // Formação feita antes do cadastro: o ponto ganha o selo junto com a decisão.
    const seal = !current.get("training") && trainee.exists ? { training: { ...trainee.data(), dueAt: null } } : {};
    const batch = this.db.batch();
    batch.update(point, { status: record.status, resubmittedAt: FieldValue.delete(), ...seal });
    batch.create(this.db.collection(`points/${pointId}/decisions`).doc(), { ...fields, at: Timestamp.fromMillis(at) });
    await batch.commit();
  }
}

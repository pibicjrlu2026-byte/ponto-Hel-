import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { PartnerPoint, PartnerTrainingRepository } from "../ports.js";
import { parsePointTraining, type PointTraining } from "../status.js";

const timestampOrNull = (ms: number | null) => (ms === null ? null : Timestamp.fromMillis(ms));

export class FirestorePartnerTrainingRepository implements PartnerTrainingRepository {
  constructor(private readonly db: Firestore) {}

  async find(uid: string): Promise<PartnerPoint | null> {
    const doc = await this.db.doc(`points/${uid}`).get();
    return doc.exists ? { uid, training: parsePointTraining(doc.get("training")) } : null;
  }

  async saveCompletion(uid: string, training: PointTraining): Promise<void> {
    await this.db.doc(`points/${uid}`).update({
      training: {
        version: training.version,
        completedAt: Timestamp.fromMillis(training.completedAt),
        score: training.score,
        dueAt: timestampOrNull(training.dueAt),
      },
    });
  }

  async listCompletedBefore(version: number): Promise<PartnerPoint[]> {
    const snap = await this.db.collection("points").where("training.version", "<", version).get();
    return snap.docs.map((d) => ({ uid: d.id, training: parsePointTraining(d.get("training")) }));
  }

  async setDueAt(uid: string, dueAt: number): Promise<void> {
    await this.db.doc(`points/${uid}`).update({ "training.dueAt": Timestamp.fromMillis(dueAt) });
  }
}

import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { TrainingEvent, TrainingEventType } from "../events.js";
import type { TrainingEventLog } from "../ports.js";

/** O Firestore recusa campos undefined; metadados ausentes simplesmente não são gravados. */
const definedOnly = (data: Record<string, unknown>) => Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));

/** points/{uid}/trainingEvents/{autoId}: só inclusão, escrito apenas pelo servidor. */
export class FirestoreTrainingEventLog implements TrainingEventLog {
  constructor(private readonly db: Firestore) {}

  async append(uid: string, event: TrainingEvent): Promise<void> {
    const { metadata, at, ...rest } = event;
    const dueAt = metadata.dueAt === undefined ? undefined : Timestamp.fromMillis(metadata.dueAt);
    await this.events(uid).add({ ...rest, at: Timestamp.fromMillis(at), metadata: definedOnly({ ...metadata, dueAt }) });
  }

  async has(uid: string, type: TrainingEventType, version: number): Promise<boolean> {
    const snap = await this.events(uid).where("type", "==", type).where("version", "==", version).limit(1).get();
    return snap.docs.length > 0;
  }

  private events(uid: string) {
    return this.db.collection(`points/${uid}/trainingEvents`);
  }
}

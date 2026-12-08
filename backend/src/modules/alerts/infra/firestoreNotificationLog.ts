import { FieldValue, type Firestore } from "firebase-admin/firestore";
import type { DeliveryRecord, NotificationLog } from "../ports.js";

export class FirestoreNotificationLog implements NotificationLog {
  constructor(private readonly db: Firestore) {}

  async record(entry: DeliveryRecord): Promise<void> {
    await this.db.collection("notifications").add({ ...entry, createdAt: FieldValue.serverTimestamp() });
  }
}

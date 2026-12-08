import { FieldValue, type Firestore } from "firebase-admin/firestore";
import type { Fix } from "../fix.js";
import type { LastLocationRepository } from "../ports.js";
import { fromFixDocument, toFixDocument } from "./fixDocument.js";

export class FirestoreLastLocationRepository implements LastLocationRepository {
  constructor(private readonly db: Firestore) {}

  async last(uid: string): Promise<Fix | null> {
    const doc = await this.locationDoc(uid).get();
    return doc.exists ? fromFixDocument(doc.data()!) : null;
  }

  async save(uid: string, fix: Fix): Promise<void> {
    await this.locationDoc(uid).set({ ...toFixDocument(fix), updatedAt: FieldValue.serverTimestamp() });
  }

  private locationDoc(uid: string) {
    return this.db.doc(`users/${uid}/private/location`);
  }
}

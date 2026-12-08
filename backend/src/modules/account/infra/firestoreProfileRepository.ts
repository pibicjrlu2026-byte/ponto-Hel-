import type { Firestore } from "firebase-admin/firestore";
import type { Profile, ProfileRepository } from "../ports.js";

export class FirestoreProfileRepository implements ProfileRepository {
  constructor(private readonly db: Firestore) {}

  async get(uid: string): Promise<Profile | null> {
    const doc = await this.db.doc(`users/${uid}`).get();
    if (!doc.exists) return null;
    const data = doc.data()!;
    return { uid, name: String(data.name), role: data.role };
  }

  async contactsOf(uid: string): Promise<string[]> {
    const snap = await this.db.collection(`users/${uid}/contacts`).get();
    return snap.docs.map((d) => d.id);
  }
}

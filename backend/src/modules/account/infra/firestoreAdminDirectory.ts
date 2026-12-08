import type { Firestore } from "firebase-admin/firestore";
import type { AdminDirectory } from "../ports.js";

export class FirestoreAdminDirectory implements AdminDirectory {
  constructor(private readonly db: Firestore) {}

  async isAdmin(uid: string): Promise<boolean> {
    return (await this.db.doc(`admins/${uid}`).get()).exists;
  }
}

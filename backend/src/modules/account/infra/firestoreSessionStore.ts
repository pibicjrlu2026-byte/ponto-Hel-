import type { Firestore } from "firebase-admin/firestore";
import type { SessionStore, StoredSession } from "../sessions.js";

const parse = (value: unknown): StoredSession[] => (Array.isArray(value) ? (value as StoredSession[]) : []);

/** users/{uid}/private/sessions: só o servidor lê; sai junto com a conta na exclusão. */
export class FirestoreSessionStore implements SessionStore {
  constructor(private readonly db: Firestore) {}

  private ref(uid: string) {
    return this.db.doc(`users/${uid}/private/sessions`);
  }

  async list(uid: string) {
    return parse((await this.ref(uid).get()).get("items"));
  }

  async update(uid: string, change: (current: StoredSession[]) => StoredSession[]) {
    return this.db.runTransaction(async (tx) => {
      const next = change(parse((await tx.get(this.ref(uid))).get("items")));
      tx.set(this.ref(uid), { items: next });
      return next;
    });
  }
}

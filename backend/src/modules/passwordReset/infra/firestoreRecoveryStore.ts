import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import type { RecoveryStore, StoredResetToken } from "../ports.js";

/**
 * Tudo em users/{uid}/private/*: as regras do Firestore negam leitura e escrita
 * pelo app (só a conta de serviço acessa) e a exclusão de conta apaga a
 * subcoleção inteira (FirestorePersonalDataStore.deleteProfile).
 */
const recoveryPath = (uid: string) => `users/${uid}/private/recovery`;
const resetPath = (uid: string) => `users/${uid}/private/passwordReset`;

export class FirestoreRecoveryStore implements RecoveryStore {
  constructor(private readonly db: Firestore) {}

  async recoveryEmail(uid: string): Promise<string | null> {
    const email = (await this.db.doc(recoveryPath(uid)).get()).get("email");
    return typeof email === "string" && email ? email : null;
  }

  async setRecoveryEmail(uid: string, email: string): Promise<void> {
    await this.db.doc(recoveryPath(uid)).set({ email, updatedAt: FieldValue.serverTimestamp() });
  }

  async removeRecoveryEmail(uid: string): Promise<void> {
    // Sem e-mail, um link pedido antes também deixa de valer.
    await this.db.doc(resetPath(uid)).delete();
    await this.db.doc(recoveryPath(uid)).delete();
  }

  async saveResetToken(uid: string, token: StoredResetToken): Promise<void> {
    await this.db.doc(resetPath(uid)).set({ secretHash: token.secretHash, expiresAt: Timestamp.fromMillis(token.expiresAtMs), createdAt: FieldValue.serverTimestamp() });
  }

  async takeResetToken(uid: string, accept: (token: StoredResetToken) => boolean): Promise<boolean> {
    const ref = this.db.doc(resetPath(uid));
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const secretHash = snap.get("secretHash");
      const expiresAt = snap.get("expiresAt");
      if (!snap.exists || typeof secretHash !== "string" || !(expiresAt instanceof Timestamp)) return false;
      if (!accept({ secretHash, expiresAtMs: expiresAt.toMillis() })) return false;
      tx.delete(ref);
      return true;
    });
  }
}

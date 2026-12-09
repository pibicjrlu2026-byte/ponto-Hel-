import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import type { EmailVerificationStore } from "../ports.js";
import type { ConfirmDecision, PendingVerification } from "../verificationCode.js";

/**
 * users/{uid}/private/emailVerification: pedido pendente (só o resumo do código).
 * users/{uid}/private/recovery: e-mail de recuperação, agora com verifiedAt.
 * users/{uid}.emailVerifiedAt: marca lida pelo app e pelas regras (companyVerified).
 * A exclusão de conta apaga a subcoleção private e o perfil inteiros.
 */
const pendingPath = (uid: string) => `users/${uid}/private/emailVerification`;
const recoveryPath = (uid: string) => `users/${uid}/private/recovery`;
const userPath = (uid: string) => `users/${uid}`;

const millis = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : null);

function parsePending(data: Record<string, unknown> | undefined): PendingVerification | null {
  if (!data) return null;
  const expiresAtMs = millis(data.expiresAt);
  const sentAtMs = millis(data.sentAt);
  const { email, codeHash, salt, attempts } = data;
  if (typeof email !== "string" || typeof codeHash !== "string" || typeof salt !== "string" || expiresAtMs === null || sentAtMs === null) return null;
  return { email, codeHash, salt, expiresAtMs, sentAtMs, attempts: typeof attempts === "number" ? attempts : 0 };
}

const pendingDoc = (p: PendingVerification) => ({
  email: p.email,
  codeHash: p.codeHash,
  salt: p.salt,
  attempts: p.attempts,
  expiresAt: Timestamp.fromMillis(p.expiresAtMs),
  sentAt: Timestamp.fromMillis(p.sentAtMs),
});

export class FirestoreEmailVerificationStore implements EmailVerificationStore {
  constructor(private readonly db: Firestore) {}

  async pending(uid: string): Promise<PendingVerification | null> {
    return parsePending((await this.db.doc(pendingPath(uid)).get()).data());
  }

  async verification(uid: string): Promise<{ verified: boolean; email: string | null }> {
    const [user, recovery] = await Promise.all([this.db.doc(userPath(uid)).get(), this.db.doc(recoveryPath(uid)).get()]);
    const email = recovery.get("email");
    return { verified: Boolean(user.get("emailVerifiedAt")), email: typeof email === "string" && email ? email : null };
  }

  async savePending(uid: string, pending: PendingVerification): Promise<void> {
    await this.db.doc(pendingPath(uid)).set(pendingDoc(pending));
  }

  async deletePending(uid: string): Promise<void> {
    await this.db.doc(pendingPath(uid)).delete();
  }

  async resolvePending(uid: string, decide: (pending: PendingVerification | null) => ConfirmDecision): Promise<ConfirmDecision> {
    const ref = this.db.doc(pendingPath(uid));
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const pending = parsePending(snap.data());
      const decision = decide(pending);
      if (decision.outcome === "verified") {
        tx.delete(ref);
        tx.set(this.db.doc(recoveryPath(uid)), { email: decision.email, verifiedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
        tx.set(this.db.doc(userPath(uid)), { emailVerifiedAt: FieldValue.serverTimestamp() }, { merge: true });
      } else if (decision.outcome === "wrong_code" && pending) {
        tx.set(ref, pendingDoc({ ...pending, attempts: pending.attempts + 1 }));
      } else if (snap.exists) {
        tx.delete(ref);
      }
      return decision;
    });
  }
}

import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { adminInviteId, adminInviteMatchesFingerprint, type StoredAdminInvite } from "../../userAdmin/adminInvite.js";
import { redeemCodeInTransaction } from "../../fieldwork/infra/redeemCodeTransaction.js";
import type { IInviteRepository, InviteRedemptionResult } from "../redeemInvite.js";

export class FirestoreInviteRepository implements IInviteRepository {
  constructor(private readonly db: Firestore) {}
  redeem({ uid, code, kind, at }: { uid: string; code: string; kind: "researcher" | "admin"; at: number }): Promise<InviteRedemptionResult> {
    const userRef = this.db.doc(`users/${uid}`);
    return this.db.runTransaction(async (tx) => {
      const profile = await tx.get(userRef);
      if (!profile.exists || profile.get("role") !== "user") return "not_personal_account";
      if (kind === "researcher") {
        const result = await redeemCodeInTransaction(this.db, tx, { uid, name: String(profile.get("name") ?? ""), code, at, profileRole: profile.get("role") });
        return result;
      }

      const codeId = adminInviteId(code);
      const inviteRef = this.db.doc(`adminInvitations/${codeId}`);
      const adminRef = this.db.doc(`admins/${uid}`);
      const researcherRef = this.db.doc(`researchers/${uid}`);
      const [inviteSnapshot, admin, researcher] = await Promise.all([tx.get(inviteRef), tx.get(adminRef), tx.get(researcherRef)]);
      const data = inviteSnapshot.data();
      if (admin.exists && inviteSnapshot.get("state") === "redeemed" && inviteSnapshot.get("redeemedBy") === uid) return "already";
      if (admin.exists) return "invalid";
      const invite = readInvite(codeId, data);
      const fingerprint = profile.get("identityFingerprint");
      if (typeof fingerprint !== "string" || !invite || !adminInviteMatchesFingerprint(invite, code, fingerprint, at)) return "invalid";
      const issuedBy = typeof data?.issuedBy === "string" ? data.issuedBy : "";
      if (!issuedBy) return "invalid";
      tx.update(inviteRef, { state: "redeemed", redeemedBy: uid, redeemedAt: Timestamp.fromMillis(at) });
      tx.create(adminRef, { name: String(profile.get("name") ?? "").slice(0, 80), grantedBy: issuedBy, createdAt: Timestamp.fromMillis(at) });
      // Administração já faz tudo que a pesquisadora faz: fica um acesso só.
      if (researcher.exists) tx.delete(researcherRef);
      return "granted";
    });
  }
}

function readInvite(id: string, data: Record<string, unknown> | undefined): StoredAdminInvite | null {
  if (!data || typeof data.salt !== "string" || typeof data.hash !== "string" || typeof data.documentSalt !== "string" || typeof data.documentHash !== "string" || (data.state !== "issued" && data.state !== "redeemed" && data.state !== "revoked")) return null;
  const expiresAt = data.expiresAt instanceof Timestamp ? data.expiresAt.toMillis() : null;
  return expiresAt === null ? null : { id, salt: data.salt, hash: data.hash, documentSalt: data.documentSalt, documentHash: data.documentHash, ...(typeof data.documentFingerprint === "string" ? { documentFingerprint: data.documentFingerprint } : {}), state: data.state, expiresAt };
}

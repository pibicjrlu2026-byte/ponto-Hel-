import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { AdminBootstrapStore, AdminBootstrapResult } from "../adminBootstrap.js";
import type { StoredAdminInvite } from "../adminInvite.js";
import { AccessCodeCipher } from "./accessCodeCipher.js";

const BOOTSTRAP_MARKER = "firebase-operator-bootstrap";

export class FirestoreAdminBootstrapStore implements AdminBootstrapStore {
  private readonly cipher = new AccessCodeCipher();
  constructor(private readonly db: Firestore, private readonly operatorAccount: string) {}

  async issueFirstAdminInvite(invite: StoredAdminInvite, at: number, shareCode?: string): Promise<AdminBootstrapResult> {
    const admins = this.db.collection("admins").limit(1);
    const issuedInvites = this.db.collection("adminInvitations").where("state", "==", "issued");
    const bootstrapRef = this.db.doc("system/adminBootstrap");
    const inviteRef = this.db.doc(`adminInvitations/${invite.id}`);
    const auditRef = this.db.collection("adminAudit").doc();
    const issuedBy = BOOTSTRAP_MARKER;

    return this.db.runTransaction(async (transaction) => {
      const [adminSnapshot, bootstrapSnapshot, inviteSnapshot] = await Promise.all([
        transaction.get(admins),
        transaction.get(bootstrapRef),
        transaction.get(issuedInvites),
      ]);
      if (adminSnapshot.docs.length > 0) return "admins_exist";
      if (bootstrapSnapshot.exists) return "already_bootstrapped";
      const hasPendingInvite = inviteSnapshot.docs.some((doc) => {
        const expiresAt = doc.get("expiresAt");
        return !(expiresAt instanceof Timestamp) || expiresAt.toMillis() > at;
      });
      if (hasPendingInvite) return "pending_invite";

      const createdAt = Timestamp.fromMillis(at);
      transaction.create(inviteRef, {
        salt: invite.salt,
        hash: invite.hash,
        documentSalt: invite.documentSalt,
        documentHash: invite.documentHash,
        ...(invite.documentFingerprint ? { documentFingerprint: invite.documentFingerprint } : {}),
        ...(shareCode ? { shareCode: this.cipher.encrypt(shareCode) } : {}),
        state: invite.state,
        expiresAt: Timestamp.fromMillis(invite.expiresAt),
        issuedBy,
        createdAt,
      });
      transaction.create(bootstrapRef, {
        state: "invite-issued",
        inviteId: invite.id,
        issuedBy,
        createdAt,
        expiresAt: Timestamp.fromMillis(invite.expiresAt),
      });
      transaction.create(auditRef, {
        actorUid: `firebase-operator:${this.operatorAccount}`,
        targetUid: null,
        action: "admin-bootstrap-invite-issued",
        fields: [],
        at: createdAt,
      });
      return "issued";
    });
  }
}

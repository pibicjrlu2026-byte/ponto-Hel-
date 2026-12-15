import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { AccessCodeCipher } from "./accessCodeCipher.js";
import type { StoredResearcherCode } from "../../fieldwork/researcherCode.js";
import type { StoredAdminInvite } from "../adminInvite.js";
import type { AccessCodeRevocation, AccessCodeType, AccessPatch, AccessUpdateResult, AuditEntry, IdempotentInviteIssue, InviteIssueRequest, ManagedAccessCode, PointFields, PointStatus, ResearcherRequestDecision, ResearcherRequestResolution, Role, UserAdminStore } from "../userAdmin.js";

const ids = async (db: Firestore, col: string) => new Set((await db.collection(col).select().get()).docs.map((d) => d.id));
const str = (v: unknown) => (typeof v === "string" ? v : "");
const millis = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : null);
const ACCESS_CODE_STATES = ["issued", "redeemed", "revoked"] as const;

export class FirestoreUserAdminStore implements UserAdminStore {
  private readonly cipher: AccessCodeCipher;
  constructor(private readonly db: Firestore, keyMaterial?: string) { this.cipher = new AccessCodeCipher(keyMaterial); }

  async profiles() {
    const snap = await this.db.collection("users").get();
    return snap.docs.map((d) => ({ uid: d.id, name: str(d.get("name")), role: (d.get("role") === "company" ? "company" : "user") as Role }));
  }

  async profile(uid: string) {
    const d = await this.db.doc(`users/${uid}`).get();
    return d.exists ? { name: str(d.get("name")), role: (d.get("role") === "company" ? "company" : "user") as Role } : null;
  }

  async updateAccess(uid: string, patch: AccessPatch, by: string, at: number): Promise<AccessUpdateResult> {
    const profileRef = this.db.doc(`users/${uid}`);
    const adminRef = this.db.doc(`admins/${uid}`);
    const researcherRef = this.db.doc(`researchers/${uid}`);
    return this.db.runTransaction(async (transaction) => {
      const [profile, admin, researcher] = await Promise.all([
        transaction.get(profileRef),
        transaction.get(adminRef),
        transaction.get(researcherRef),
      ]);
      if (!profile.exists) return "not_found";
      const role = profile.get("role");
      if (role !== "user" && role !== "company") return "invalid";
      const nextRole = patch.role ?? role;
      const nextAdmin = patch.admin ?? admin.exists;
      const nextResearcher = patch.researcher ?? researcher.exists;
      if ((nextRole === "company" && (nextAdmin || nextResearcher)) || (nextAdmin && nextResearcher)) return "invalid";

      const profilePatch: Partial<{ name: string; role: Role }> = {};
      if (patch.name !== undefined) profilePatch.name = patch.name;
      if (patch.role !== undefined) profilePatch.role = patch.role;
      if (Object.keys(profilePatch).length) transaction.update(profileRef, profilePatch);
      if (patch.admin !== undefined && patch.admin !== admin.exists) {
        if (patch.admin) transaction.set(adminRef, { grantedBy: by, createdAt: Timestamp.fromMillis(at) });
        else transaction.delete(adminRef);
      }
      if (patch.researcher !== undefined && patch.researcher !== researcher.exists) {
        if (patch.researcher) {
          transaction.set(researcherRef, {
            name: patch.name ?? str(profile.get("name")).slice(0, 80),
            grantedBy: by,
            createdAt: Timestamp.fromMillis(at),
          });
        } else transaction.delete(researcherRef);
      }
      return "updated";
    });
  }

  async points() {
    const snap = await this.db.collection("points").get();
    return new Map(
      snap.docs.flatMap((d) => {
        const status = d.get("status");
        if (status !== "pending" && status !== "liberado" && status !== "bloqueado") return [];
        return [[
          d.id,
          { name: str(d.get("name")), activity: str(d.get("activity")), address: str(d.get("address")), phone: str(d.get("phone")), hours: str(d.get("hours")), status: status as PointStatus },
        ]];
      }),
    );
  }

  async updatePoint(uid: string, fields: Partial<PointFields>) {
    await this.db.doc(`points/${uid}`).update(fields);
  }

  admins = () => ids(this.db, "admins");
  researchers = () => ids(this.db, "researchers");

  async recoveryEmails() {
    const snap = await this.db.collectionGroup("private").get();
    return new Set(snap.docs.filter((d) => d.id === "recovery" && typeof d.get("email") === "string").map((d) => d.ref.parent.parent!.id));
  }

  async resolveResearcherRequest(uid: string, decision: ResearcherRequestDecision, by: string, at: number): Promise<ResearcherRequestResolution> {
    const profileRef = this.db.doc(`users/${uid}`);
    const requestRef = this.db.doc(`researcherRequests/${uid}`);
    const researcherRef = this.db.doc(`researchers/${uid}`);
    const adminRef = this.db.doc(`admins/${uid}`);
    return this.db.runTransaction(async (transaction) => {
      const [profile, request, researcher, admin] = await Promise.all([
        transaction.get(profileRef),
        transaction.get(requestRef),
        transaction.get(researcherRef),
        transaction.get(adminRef),
      ]);
      if (!profile.exists) return "not_found";
      if (profile.get("role") !== "user" || admin.exists) return "not_personal_account";
      if (!request.exists) return "not_found";
      if (decision === "grant" && !researcher.exists) {
        transaction.create(researcherRef, {
          name: str(profile.get("name")).slice(0, 80),
          grantedBy: by,
          createdAt: Timestamp.fromMillis(at),
        });
      }
      transaction.delete(requestRef);
      return decision === "grant" ? "granted" : "denied";
    });
  }

  async createResearcherCode(code: StoredResearcherCode, by: string, at: number, shareCode?: string) {
    await this.db.doc(`researcherCodes/${code.id}`).create({
      salt: code.salt,
      hash: code.hash,
      state: code.state,
      expiresAt: Timestamp.fromMillis(code.expiresAt),
      issuedBy: by,
      createdAt: Timestamp.fromMillis(at),
      ...(shareCode ? { shareCode: this.cipher.encrypt(shareCode) } : {}),
    });
  }

  async createAdminInvite(invite: StoredAdminInvite, by: string, at: number, shareCode?: string) {
    await this.db.doc(`adminInvitations/${invite.id}`).create({
      salt: invite.salt,
      hash: invite.hash,
      documentSalt: invite.documentSalt,
      documentHash: invite.documentHash,
      ...(invite.documentFingerprint ? { documentFingerprint: invite.documentFingerprint } : {}),
      state: invite.state,
      expiresAt: Timestamp.fromMillis(invite.expiresAt),
      issuedBy: by,
      createdAt: Timestamp.fromMillis(at),
      ...(shareCode ? { shareCode: this.cipher.encrypt(shareCode) } : {}),
    });
  }

  async issueResearcherCodeIdempotently(code: StoredResearcherCode, by: string, at: number, shareCode: string, request: InviteIssueRequest): Promise<IdempotentInviteIssue> {
    const codeRef = this.db.doc(`researcherCodes/${code.id}`);
    const keyRef = this.db.doc(`inviteIssueKeys/${request.keyId}`);
    return this.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(keyRef);
      if (existing.exists) {
        if (existing.get("requestFingerprint") !== request.requestFingerprint || existing.get("type") !== "researcher") return { status: "conflict" };
        const replayCode = this.cipher.decrypt(existing.get("shareCode"));
        const expiresAt = millis(existing.get("expiresAt"));
        if (!replayCode || expiresAt === null) return { status: "conflict" };
        return { status: "replayed", id: str(existing.get("codeId")), code: replayCode, expiresAt };
      }
      transaction.create(codeRef, {
        salt: code.salt, hash: code.hash, state: code.state, expiresAt: Timestamp.fromMillis(code.expiresAt),
        issuedBy: by, createdAt: Timestamp.fromMillis(at), shareCode: this.cipher.encrypt(shareCode),
      });
      transaction.create(keyRef, {
        type: "researcher", requestFingerprint: request.requestFingerprint, codeId: code.id,
        shareCode: this.cipher.encrypt(shareCode), expiresAt: Timestamp.fromMillis(code.expiresAt), createdAt: Timestamp.fromMillis(at),
      });
      return { status: "created", id: code.id, code: shareCode, expiresAt: code.expiresAt };
    });
  }

  async issueAdminInviteIdempotently(invite: StoredAdminInvite, by: string, at: number, shareCode: string, request: InviteIssueRequest): Promise<IdempotentInviteIssue> {
    const codeRef = this.db.doc(`adminInvitations/${invite.id}`);
    const keyRef = this.db.doc(`inviteIssueKeys/${request.keyId}`);
    return this.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(keyRef);
      if (existing.exists) {
        if (existing.get("requestFingerprint") !== request.requestFingerprint || existing.get("type") !== "admin") return { status: "conflict" };
        const replayCode = this.cipher.decrypt(existing.get("shareCode"));
        const expiresAt = millis(existing.get("expiresAt"));
        if (!replayCode || expiresAt === null) return { status: "conflict" };
        return { status: "replayed", id: str(existing.get("codeId")), code: replayCode, expiresAt };
      }
      transaction.create(codeRef, {
        salt: invite.salt, hash: invite.hash, documentSalt: invite.documentSalt, documentHash: invite.documentHash,
        ...(invite.documentFingerprint ? { documentFingerprint: invite.documentFingerprint } : {}),
        state: invite.state, expiresAt: Timestamp.fromMillis(invite.expiresAt), issuedBy: by,
        createdAt: Timestamp.fromMillis(at), shareCode: this.cipher.encrypt(shareCode),
      });
      transaction.create(keyRef, {
        type: "admin", requestFingerprint: request.requestFingerprint, codeId: invite.id,
        shareCode: this.cipher.encrypt(shareCode), expiresAt: Timestamp.fromMillis(invite.expiresAt), createdAt: Timestamp.fromMillis(at),
      });
      return { status: "created", id: invite.id, code: shareCode, expiresAt: invite.expiresAt };
    });
  }

  async accessCodes(page?: number, limit?: number): Promise<ManagedAccessCode[]> {
    const paged = page !== undefined && limit !== undefined;
    const offset = paged ? (page! - 1) * limit! : 0;
    const [researcherCodes, adminInvites] = await Promise.all([
      paged ? this.db.collection("researcherCodes").orderBy("createdAt", "desc").limit(offset + limit!).get() : this.db.collection("researcherCodes").get(),
      paged ? this.db.collection("adminInvitations").orderBy("createdAt", "desc").limit(offset + limit!).get() : this.db.collection("adminInvitations").get(),
    ]);
    const parse = (docs: typeof researcherCodes.docs, type: AccessCodeType): ManagedAccessCode[] =>
      docs.flatMap((doc) => {
        const data = doc.data();
        const createdAt = millis(data.createdAt);
        const expiresAt = millis(data.expiresAt);
        if (
          !ACCESS_CODE_STATES.includes(data.state as (typeof ACCESS_CODE_STATES)[number]) ||
          createdAt === null ||
          expiresAt === null
        ) {
          return [];
        }
        return [{
          id: doc.id,
          type,
          state: data.state as ManagedAccessCode["state"],
          createdAt,
          expiresAt,
          redeemedAt: millis(data.usedAt) ?? millis(data.redeemedAt),
          redeemedBy: str(data.usedBy) || str(data.redeemedBy) || null,
          redeemedByName: str(data.usedByName) || str(data.redeemedByName) || null,
          shareCode: data.state === "issued" && expiresAt > Date.now() ? this.cipher.decrypt(data.shareCode) : null,
        }];
      });
    const merged = [...parse(researcherCodes.docs, "researcher"), ...parse(adminInvites.docs, "admin")].sort((a, b) => b.createdAt - a.createdAt);
    const missingNames = [...new Set(merged.filter((code) => code.redeemedBy && !code.redeemedByName).map((code) => code.redeemedBy!))];
    if (missingNames.length) {
      const profiles = await Promise.all(missingNames.map((uid) => this.db.doc(`users/${uid}`).get()));
      const names = new Map<string, string>();
      for (const profile of profiles) {
        const name = str(profile.get("name"));
        if (name) names.set(profile.id, name);
      }
      for (const code of merged) {
        if (code.redeemedBy && !code.redeemedByName) code.redeemedByName = names.get(code.redeemedBy) ?? null;
      }
    }
    return paged ? merged.slice(offset, offset + limit!) : merged;
  }

  async accessCodeCount(): Promise<number> {
    const [researcher, admin] = await Promise.all([this.db.collection("researcherCodes").count().get(), this.db.collection("adminInvitations").count().get()]);
    return researcher.data().count + admin.data().count;
  }

  async revokeAccessCode(type: AccessCodeType, id: string, by: string, at: number): Promise<AccessCodeRevocation> {
    const collection = type === "researcher" ? "researcherCodes" : "adminInvitations";
    const ref = this.db.doc(`${collection}/${id}`);
    return this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) return "not_found";
      if (snapshot.get("state") !== "issued" || (millis(snapshot.get("expiresAt")) ?? 0) <= at) return "inactive";
      transaction.update(ref, {
        state: "revoked",
        revokedBy: by,
        revokedAt: Timestamp.fromMillis(at),
      });
      return "revoked";
    });
  }

  async audit(entry: AuditEntry) {
    await this.db.collection("adminAudit").add({ ...entry, at: Timestamp.fromMillis(entry.at) });
  }
}

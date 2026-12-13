import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { StoredResearcherCode } from "../../fieldwork/researcherCode.js";
import type { StoredAdminInvite } from "../adminInvite.js";
import type { AccessPatch, AccessUpdateResult, AuditEntry, PointFields, PointStatus, ResearcherRequestDecision, ResearcherRequestResolution, Role, UserAdminStore } from "../userAdmin.js";

const ids = async (db: Firestore, col: string) => new Set((await db.collection(col).select().get()).docs.map((d) => d.id));
const str = (v: unknown) => (typeof v === "string" ? v : "");

export class FirestoreUserAdminStore implements UserAdminStore {
  constructor(private readonly db: Firestore) {}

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
      if (nextRole === "company" && (nextAdmin || nextResearcher)) return "invalid";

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
      snap.docs.map((d) => [
        d.id,
        { name: str(d.get("name")), activity: str(d.get("activity")), address: str(d.get("address")), phone: str(d.get("phone")), hours: str(d.get("hours")), status: (d.get("status") ?? "pending") as PointStatus },
      ]),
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
    return this.db.runTransaction(async (transaction) => {
      const [profile, request, researcher] = await Promise.all([
        transaction.get(profileRef),
        transaction.get(requestRef),
        transaction.get(researcherRef),
      ]);
      if (!profile.exists) return "not_found";
      if (profile.get("role") !== "user") return "not_personal_account";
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

  async createResearcherCode(code: StoredResearcherCode, by: string, at: number) {
    await this.db.doc(`researcherCodes/${code.id}`).create({
      salt: code.salt,
      hash: code.hash,
      state: code.state,
      expiresAt: Timestamp.fromMillis(code.expiresAt),
      issuedBy: by,
      createdAt: Timestamp.fromMillis(at),
    });
  }

  async createAdminInvite(invite: StoredAdminInvite, by: string, at: number) {
    await this.db.doc(`adminInvitations/${invite.id}`).create({
      salt: invite.salt,
      hash: invite.hash,
      documentSalt: invite.documentSalt,
      documentHash: invite.documentHash,
      state: invite.state,
      expiresAt: Timestamp.fromMillis(invite.expiresAt),
      issuedBy: by,
      createdAt: Timestamp.fromMillis(at),
    });
  }

  async audit(entry: AuditEntry) {
    await this.db.collection("adminAudit").add({ ...entry, at: Timestamp.fromMillis(entry.at) });
  }
}

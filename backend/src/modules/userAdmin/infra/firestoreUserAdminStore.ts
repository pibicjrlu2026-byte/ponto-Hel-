import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { StoredResearcherCode } from "../../fieldwork/researcherCode.js";
import type { StoredAdminInvite } from "../adminInvite.js";
import type { AccessCodeRevocation, AccessCodeType, AccessPatch, AccessUpdateResult, AuditEntry, ManagedAccessCode, PointFields, PointStatus, ResearcherRequestDecision, ResearcherRequestResolution, Role, UserAdminStore } from "../userAdmin.js";

const ids = async (db: Firestore, col: string) => new Set((await db.collection(col).select().get()).docs.map((d) => d.id));
const str = (v: unknown) => (typeof v === "string" ? v : "");
const millis = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : null);
const ACCESS_CODE_STATES = ["issued", "redeemed", "revoked"] as const;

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

  async accessCodes(): Promise<ManagedAccessCode[]> {
    const [researcherCodes, adminInvites] = await Promise.all([
      this.db.collection("researcherCodes").get(),
      this.db.collection("adminInvitations").get(),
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
        }];
      });
    return [...parse(researcherCodes.docs, "researcher"), ...parse(adminInvites.docs, "admin")];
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

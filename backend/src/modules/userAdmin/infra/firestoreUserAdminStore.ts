import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { StoredResearcherCode } from "../../fieldwork/researcherCode.js";
import type { AuditEntry, PointFields, PointStatus, Role, UserAdminStore } from "../userAdmin.js";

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

  async updateProfile(uid: string, patch: Partial<{ name: string; role: Role }>) {
    await this.db.doc(`users/${uid}`).update(patch);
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

  async setAdmin(uid: string, on: boolean, by: string, at: number) {
    const ref = this.db.doc(`admins/${uid}`);
    if (on) await ref.set({ grantedBy: by, createdAt: Timestamp.fromMillis(at) });
    else await ref.delete();
  }

  async setResearcher(uid: string, on: boolean, name: string, by: string, at: number) {
    const ref = this.db.doc(`researchers/${uid}`);
    if (on) await ref.set({ name: name.slice(0, 80), grantedBy: by, createdAt: Timestamp.fromMillis(at) });
    else await ref.delete();
  }

  async saveResearcherCode(code: StoredResearcherCode, by: string, at: number) {
    await this.db.doc("config/researcherCode").set({ ...code, updatedBy: by, updatedAt: Timestamp.fromMillis(at) });
  }

  async audit(entry: AuditEntry) {
    await this.db.collection("adminAudit").add({ ...entry, at: Timestamp.fromMillis(entry.at) });
  }
}

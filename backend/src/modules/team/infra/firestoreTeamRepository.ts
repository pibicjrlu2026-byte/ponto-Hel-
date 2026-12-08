import type { Firestore } from "firebase-admin/firestore";
import type { StaffMember, TeamRepository } from "../ports.js";

/** Teto de pessoas por equipe lidas de uma vez. */
const MAX_STAFF = 50;

/** staff/{uid}: { pointUid, name, inviteCode, createdAt }. */
export class FirestoreTeamRepository implements TeamRepository {
  constructor(private readonly db: Firestore) {}

  async staffOf(pointUid: string): Promise<string[]> {
    const snap = await this.db.collection("staff").where("pointUid", "==", pointUid).limit(MAX_STAFF).get();
    return snap.docs.map((d) => d.id).filter((uid) => uid !== pointUid);
  }

  async member(uid: string): Promise<StaffMember | null> {
    const doc = await this.db.doc(`staff/${uid}`).get();
    const pointUid = doc.get("pointUid");
    return doc.exists && typeof pointUid === "string" ? { uid, pointUid, name: String(doc.get("name") ?? "") } : null;
  }

  async remove(uid: string): Promise<void> {
    await this.db.doc(`staff/${uid}`).delete();
  }
}

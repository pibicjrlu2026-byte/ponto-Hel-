import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { DraftStore, PointDraft } from "../drafts.js";

/** pointDrafts/{id}: as regras negam a todo app; só a API lê e grava. */
export const POINT_DRAFTS = "pointDrafts";
const MAX_DRAFTS = 200;
const str = (v: unknown) => (typeof v === "string" ? v : "");

function toDraft(id: string, d: Record<string, unknown>): PointDraft {
  return {
    id, createdBy: str(d.createdBy), createdByName: str(d.createdByName) || "Equipe", name: str(d.name), step: typeof d.step === "number" ? d.step : 0,
    form: (d.form ?? {}) as Record<string, unknown>, position: (d.position ?? null) as PointDraft["position"],
    updatedAt: d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : 0,
  };
}

export class FirestoreDraftStore implements DraftStore {
  constructor(private readonly db: Firestore) {}

  async list(createdBy: string | null) {
    const all = this.db.collection(POINT_DRAFTS);
    const snap = await (createdBy ? all.where("createdBy", "==", createdBy) : all).limit(MAX_DRAFTS).get();
    return snap.docs.map((d) => toDraft(d.id, d.data()));
  }

  async get(id: string) {
    const snap = await this.db.doc(`${POINT_DRAFTS}/${id}`).get();
    return snap.exists ? toDraft(id, snap.data() ?? {}) : null;
  }

  async save({ id, updatedAt, ...draft }: PointDraft, expireAt: number) {
    await this.db.doc(`${POINT_DRAFTS}/${id}`).set({ ...draft, updatedAt: Timestamp.fromMillis(updatedAt), expireAt: Timestamp.fromMillis(expireAt) });
  }

  async remove(id: string) {
    await this.db.doc(`${POINT_DRAFTS}/${id}`).delete();
  }

  async personName(uid: string) {
    return str((await this.db.doc(`users/${uid}`).get()).get("name")).trim() || null;
  }
}

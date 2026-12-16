import type { Firestore } from "firebase-admin/firestore";
import { parsePointTraining } from "../../training/status.js";
import type { AccountState, FieldworkStore, MappedShopRecord } from "../ports.js";
import type { VisitStatus } from "../stage.js";
import type { ResearcherCodeStore } from "../researcherCodePorts.js";
import { redeemCodeInTransaction } from "./redeemCodeTransaction.js";

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
const millis = (v: unknown): number | null => {
  if (typeof v === "number") return v;
  if (v && typeof (v as { toMillis?: unknown }).toMillis === "function") return (v as { toMillis(): number }).toMillis();
  return null;
};
const STATUSES: VisitStatus[] = ["pending", "validated", "rejected"];

function toRecord(id: string, d: Record<string, unknown>): MappedShopRecord | null {
  if (typeof d.createdBy !== "string") return null;
  return {
    id,
    createdBy: d.createdBy,
    shopName: text(d.shopName),
    neighborhood: text(d.neighborhood),
    status: STATUSES.includes(d.status as VisitStatus) ? (d.status as VisitStatus) : "pending",
    pointUid: text(d.pointUid),
    createdAt: millis(d.createdAt) ?? 0,
  };
}

/** mappedShops, researchers, admins, users e points pelo Admin SDK. */
export class FirestoreFieldworkStore implements FieldworkStore {
  constructor(private readonly db: Firestore) {}

  async isAdmin(uid: string) {
    return (await this.db.doc(`admins/${uid}`).get()).exists;
  }

  async isFieldTeam(uid: string) {
    const [researcher, admin] = await Promise.all([this.db.doc(`researchers/${uid}`).get(), this.isAdmin(uid)]);
    return researcher.exists || admin;
  }

  async shops(limit: number) {
    const snap = await this.db.collection("mappedShops").limit(limit).get();
    return snap.docs
      .flatMap((d) => toRecord(d.id, d.data()) ?? [])
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  async accountState(uid: string): Promise<AccountState> {
    const [user, point] = await Promise.all([this.db.doc(`users/${uid}`).get(), this.db.doc(`points/${uid}`).get()]);
    return {
      emailVerified: user.exists && user.get("emailVerifiedAt") != null,
      point: point.exists ? { status: String(point.get("status") ?? "pending"), training: parsePointTraining(point.get("training")) } : null,
    };
  }
}

/** config/researcherCode (só o servidor lê) e researchers/{uid}. */
export class FirestoreResearcherCodeStore implements ResearcherCodeStore {
  constructor(private readonly db: Firestore) {}

  async redeem(uid: string, name: string, code: unknown, at: number) {
    return this.db.runTransaction(async (transaction) => {
      const profile = await transaction.get(this.db.doc(`users/${uid}`));
      if (!profile.exists) return "not_personal_account" as const;
      return redeemCodeInTransaction(this.db, transaction, {
        uid,
        name,
        code,
        at,
        profileRole: profile.get("role"),
      });
    });
  }
}

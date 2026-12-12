import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { parsePointTraining } from "../../training/status.js";
import type { AccountState, FieldworkStore, MappedShopRecord } from "../ports.js";
import type { VisitStatus } from "../stage.js";
import type { ResearcherCodeStore } from "../redeemResearcherCode.js";
import type { StoredResearcherCode } from "../researcherCode.js";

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
    shopEmail: text(d.shopEmail),
    status: STATUSES.includes(d.status as VisitStatus) ? (d.status as VisitStatus) : "pending",
    inviteCode: text(d.inviteCode),
    inviteEmailSentAt: millis(d.inviteEmailSentAt),
    pointUid: text(d.pointUid),
    createdAt: millis(d.createdAt) ?? 0,
  };
}

/** mappedShops, shopInvites, researchers, admins, users e points pelo Admin SDK. */
export class FirestoreFieldworkStore implements FieldworkStore {
  constructor(private readonly db: Firestore) {}

  async isAdmin(uid: string) {
    return (await this.db.doc(`admins/${uid}`).get()).exists;
  }

  async isFieldTeam(uid: string) {
    const [researcher, admin] = await Promise.all([this.db.doc(`researchers/${uid}`).get(), this.isAdmin(uid)]);
    return researcher.exists || admin;
  }

  async shop(id: string) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
    const snap = await this.db.doc(`mappedShops/${id}`).get();
    return snap.exists ? toRecord(snap.id, snap.data() ?? {}) : null;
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

  async createInvite(code: string, shop: MappedShopRecord, by: string, expiresAtMs: number) {
    try {
      await this.db.doc(`shopInvites/${code}`).create({
        mappedShopId: shop.id,
        ...(shop.shopName ? { shopName: shop.shopName } : {}),
        createdBy: by,
        createdAt: Timestamp.now(),
        expiresAt: Timestamp.fromMillis(expiresAtMs),
      });
      return true;
    } catch {
      return false;
    }
  }

  async markInviteSent(shopId: string, code: string, sentAtMs: number) {
    await this.db.doc(`mappedShops/${shopId}`).update({ inviteCode: code, inviteEmailSentAt: Timestamp.fromMillis(sentAtMs) });
  }
}

/** config/researcherCode (só o servidor lê) e researchers/{uid}. */
export class FirestoreResearcherCodeStore implements ResearcherCodeStore {
  constructor(private readonly db: Firestore) {}

  async current(): Promise<StoredResearcherCode | null> {
    const d = (await this.db.doc("config/researcherCode").get()).data();
    if (!d || typeof d.salt !== "string" || typeof d.hash !== "string") return null;
    return { salt: d.salt, hash: d.hash, active: d.active !== false };
  }

  async isResearcher(uid: string): Promise<boolean> {
    return (await this.db.doc(`researchers/${uid}`).get()).exists;
  }

  async grant(uid: string, name: string, at: number): Promise<void> {
    const batch = this.db.batch();
    batch.set(this.db.doc(`researchers/${uid}`), { name: name.slice(0, 80), grantedBy: "codigo", createdAt: Timestamp.fromMillis(at) });
    batch.delete(this.db.doc(`researcherRequests/${uid}`));
    await batch.commit();
  }
}

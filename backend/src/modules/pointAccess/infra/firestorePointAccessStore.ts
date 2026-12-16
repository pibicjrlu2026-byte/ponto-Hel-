import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import { isPersistedPoint } from "../../pointRegistry/pointAdmin.js";
import { SHOP_TYPES } from "../../pointRegistry/registry.js";
import { AccessCodeCipher } from "../../userAdmin/infra/accessCodeCipher.js";
import type { AccessInfo, NewPointAccount, PointAccessStore, StartResult, VisitAccess } from "../pointAccess.js";

/** firstAccess/{uid}: senha provisória cifrada. Só o servidor lê; some no primeiro login. */
export const FIRST_ACCESS = "firstAccess";
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);

export class FirestorePointAccessStore implements PointAccessStore {
  private readonly cipher: AccessCodeCipher;
  constructor(private readonly db: Firestore, keyMaterial?: string) {
    this.cipher = new AccessCodeCipher(keyMaterial);
  }

  async visit(id: string): Promise<VisitAccess | null> {
    const snap = await this.db.doc(`mappedShops/${id}`).get();
    return snap.exists ? { createdBy: str(snap.get("createdBy")) ?? "", pointUid: str(snap.get("pointUid")), rejected: snap.get("status") === "rejected" } : null;
  }

  async authorOf(pointUid: string) {
    const snap = await this.db.collection("mappedShops").where("pointUid", "==", pointUid).limit(1).get();
    return str(snap.docs[0]?.get("createdBy"));
  }

  async hasProfile(uid: string) {
    return (await this.db.doc(`users/${uid}`).get()).exists;
  }

  async createAccount(a: NewPointAccount) {
    const visitRef = this.db.doc(`mappedShops/${a.visitId}`);
    const at = Timestamp.fromMillis(a.at);
    return this.db.runTransaction(async (tx) => {
      const [visit, contact] = await Promise.all([tx.get(visitRef), tx.get(this.db.doc(`mappedShops/${a.visitId}/private/contact`))]);
      if (!visit.exists || visit.get("pointUid")) return "visit_changed" as const;
      const name = str(visit.get("shopName")) ?? "Ponto de acolhimento";
      const type = String(visit.get("shopType"));
      const address = [visit.get("address"), visit.get("neighborhood")].filter(Boolean).join(" · ").slice(0, 160);
      const phone = str(contact.get("phone"));
      const position = typeof visit.get("lat") === "number" && typeof visit.get("lng") === "number" ? { lat: visit.get("lat"), lng: visit.get("lng") } : {};
      // Sem consentVersion: os termos são aceitos por quem responde pelo ponto, no primeiro login.
      tx.create(this.db.doc(`users/${a.uid}`), {
        name, role: "company", createdAt: at, createdByTeam: true, temporaryPassword: true,
        ...(a.identityFingerprint ? { identityFingerprint: a.identityFingerprint } : {}),
      });
      tx.set(this.db.doc(`points/${a.uid}`), {
        name,
        activity: type in SHOP_TYPES ? SHOP_TYPES[type as keyof typeof SHOP_TYPES] : "",
        address,
        ...(phone ? { phone } : {}),
        ...(visit.get("hoursText") ? { hours: visit.get("hoursText") } : {}),
        ...(visit.get("schedule") ? { schedule: visit.get("schedule") } : {}),
        ...(visit.get("staff") ? { employeeCountRange: visit.get("staff") } : {}),
        ...(visit.get("territory") ? { territory: visit.get("territory") } : {}),
        ...(a.kind === "cnpj" ? { cnpj: a.document } : {}),
        ...position,
        status: "pending",
        createdAt: at,
      });
      tx.update(visitRef, { pointUid: a.uid });
      if (a.kind === "cnpj") tx.set(this.db.doc(`mappedShops/${a.visitId}/private/contact`), { cnpj: a.document }, { merge: true });
      tx.set(this.db.doc(`${FIRST_ACCESS}/${a.uid}`), { password: this.cipher.encrypt(a.password), document: a.kind === "cnpj" ? a.document : null, createdBy: a.createdBy, createdAt: at });
      return "created" as const;
    });
  }

  async firstAccess(uid: string): Promise<(AccessInfo & { createdAtMs: number }) | null> {
    const snap = await this.db.doc(`${FIRST_ACCESS}/${uid}`).get();
    const password = snap.exists ? this.cipher.decrypt(snap.get("password")) : null;
    return password ? { document: str(snap.get("document")), password, createdAtMs: snap.get("createdAt")?.toMillis?.() ?? 0 } : null;
  }

  async clearFirstAccess(uid: string) {
    await this.db.doc(`${FIRST_ACCESS}/${uid}`).delete();
  }

  async start(uid: string, o: { consentVersion: string | null; passwordChanged: boolean; territory: string; at: number }): Promise<StartResult | null> {
    const userRef = this.db.doc(`users/${uid}`);
    const pointRef = this.db.doc(`points/${uid}`);
    const at = Timestamp.fromMillis(o.at);
    return this.db.runTransaction(async (tx) => {
      const [user, point] = await Promise.all([tx.get(userRef), tx.get(pointRef)]);
      if (!user.exists || user.get("role") !== "company") return null;
      tx.delete(this.db.doc(`${FIRST_ACCESS}/${uid}`));
      // Conta antiga, de quando o ponto era cadastrado à parte: o ponto passa a existir.
      if (!isPersistedPoint(point.data())) tx.set(pointRef, { name: user.get("name"), territory: o.territory, status: "pending", createdAt: at }, { merge: true });
      const patch = {
        ...(o.consentVersion ? { consentVersion: o.consentVersion, consentAt: at } : {}),
        ...(o.passwordChanged ? { temporaryPassword: FieldValue.delete() } : {}),
      };
      if (Object.keys(patch).length) tx.update(userRef, patch);
      return {
        temporaryPassword: !o.passwordChanged && user.get("temporaryPassword") === true,
        needsConsent: !o.consentVersion && !user.get("consentVersion"),
      };
    });
  }
}

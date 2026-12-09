import type { Firestore, Timestamp } from "firebase-admin/firestore";
import { sentAlertDocs } from "../../alerts/infra/sentAlerts.js";
import { APPROVED_STATUS } from "../../points/point.js";
import type { SafetyCodeAccess } from "../ports.js";

export class FirestoreSafetyCodeAccess implements SafetyCodeAccess {
  constructor(private readonly db: Firestore) {}

  async isApprovedPoint(pointId: string): Promise<boolean> {
    const snap = await this.db.doc(`points/${pointId}`).get();
    return snap.exists && snap.get("status") === APPROVED_STATUS;
  }

  async isStaffOf(uid: string, pointId: string): Promise<boolean> {
    const snap = await this.db.doc(`staff/${uid}`).get();
    return snap.exists && snap.get("pointUid") === pointId;
  }

  async hasOpenAlert(fromUid: string, pointId: string, sinceMs: number): Promise<boolean> {
    // O alerta para o ponto não tem mais fromUid (issue #149): a busca passa pelo índice alertSenders.
    return (await sentAlertDocs(this.db, fromUid)).some(
      (d) =>
        d.get("toUid") === pointId &&
        d.get("toType") === "company" &&
        d.get("status") !== "closed" &&
        ((d.get("createdAt") as Timestamp | undefined)?.toMillis() ?? 0) >= sinceMs,
    );
  }
}

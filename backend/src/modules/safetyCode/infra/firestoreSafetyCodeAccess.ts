import type { Firestore, Timestamp } from "firebase-admin/firestore";
import { APPROVED_STATUS } from "../../points/point.js";
import type { SafetyCodeAccess } from "../ports.js";

/** Teto de alertas lidos por pessoa ao procurar os abertos (igual ao do trajeto). */
const MAX_ALERTS_SCANNED = 200;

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
    // Só igualdade na consulta (dispensa índice composto); o resto é filtrado aqui.
    const snap = await this.db.collection("alerts").where("fromUid", "==", fromUid).limit(MAX_ALERTS_SCANNED).get();
    return snap.docs.some(
      (d) =>
        d.get("toUid") === pointId &&
        d.get("toType") === "company" &&
        d.get("status") !== "closed" &&
        ((d.get("createdAt") as Timestamp | undefined)?.toMillis() ?? 0) >= sinceMs,
    );
  }
}

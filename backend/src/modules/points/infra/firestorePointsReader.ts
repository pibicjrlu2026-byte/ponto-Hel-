import type { Firestore } from "firebase-admin/firestore";
import { APPROVED_STATUS, MAX_APPROVED_POINTS, toApprovedPoint, type ApprovedPoint } from "../point.js";
import type { PointsReader } from "../ports.js";

export class FirestorePointsReader implements PointsReader {
  constructor(private readonly db: Firestore) {}

  async listApproved(): Promise<ApprovedPoint[]> {
    const snap = await this.db.collection("points").where("status", "==", APPROVED_STATUS).limit(MAX_APPROVED_POINTS).get();
    return snap.docs.flatMap((doc) => {
      const point = toApprovedPoint(doc.id, doc.data());
      return point ? [point] : [];
    });
  }
}

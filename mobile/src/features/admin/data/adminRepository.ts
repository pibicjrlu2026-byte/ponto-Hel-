import { collection, doc, getDocs, query, updateDoc, where } from "firebase/firestore";
import { getFirebase } from "@/shared/firebase/client";
import type { PointDoc, PointStatus } from "@/features/points/domain/types";

export type PendingPoint = { id: string; name: string; address: string };
export type Decision = Extract<PointStatus, "liberado" | "bloqueado">;

/** Só funciona para quem está em admins/ (as regras do Firestore conferem). */
export interface AdminRepository {
  listPending(): Promise<PendingPoint[]>;
  decide(pointId: string, status: Decision): Promise<void>;
}

export const firestoreAdminRepository: AdminRepository = {
  async listPending() {
    const snap = await getDocs(query(collection(getFirebase().db, "points"), where("status", "==", "pending")));
    return snap.docs.map((d) => {
      const p = d.data() as PointDoc;
      return { id: d.id, name: p.name, address: p.address ?? "" };
    });
  },

  async decide(pointId, status) {
    await updateDoc(doc(getFirebase().db, "points", pointId), { status });
  },
};

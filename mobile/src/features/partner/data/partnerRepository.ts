import { doc, getDoc, serverTimestamp, setDoc, updateDoc, type WithFieldValue } from "firebase/firestore";
import { loadDecisions } from "@/features/admin/data/adminRepository";
import { getFirebase } from "@/shared/firebase/client";
import type { PointDoc } from "@/features/points/domain/types";
import type { MyPoint, PointInput } from "../domain/pointForm";
import { currentTerritory } from "@/shared/config/territory";

/** companies/{uid}: privado, só o próprio estabelecimento e admins leem. */
type CompanyDoc = { cnpj: string };

export interface PartnerRepository {
  load(uid: string): Promise<MyPoint | null>;
  save(uid: string, input: PointInput, exists: boolean): Promise<void>;
}

export const firestorePartnerRepository: PartnerRepository = {
  async load(uid) {
    const { db } = getFirebase();
    const [point, company, decisions] = await Promise.all([
      getDoc(doc(db, "points", uid)),
      getDoc(doc(db, "companies", uid)),
      loadDecisions(uid, 1).catch(() => []),
    ]);
    if (!point.exists()) return null;
    const last = decisions[0];
    return {
      ...(point.data() as PointDoc),
      cnpj: company.exists() ? (company.data() as CompanyDoc).cnpj : null,
      lastDecision: last ? { status: last.status, reason: last.reason } : null,
    };
  },

  /** Cadastro entra como pendente; só um admin libera no mapa (issue #48). */
  async save(uid, input, exists) {
    const { db } = getFirebase();
    const ref = doc(db, "points", uid);
    const data = {
      name: input.name.trim(),
      activity: input.activity.trim(),
      address: input.address.trim(),
      phone: input.phone.trim(),
      hours: input.hours.trim(),
      lat: input.lat,
      lng: input.lng,
    };
    if (exists) {
      await updateDoc(ref, data);
    } else {
      const created: WithFieldValue<PointDoc> = { ...data, territory: currentTerritory().id, status: "pending", createdAt: serverTimestamp() };
      await setDoc(ref, created);
    }
    const company: CompanyDoc = { cnpj: input.cnpj };
    await setDoc(doc(db, "companies", uid), company);
  },
};

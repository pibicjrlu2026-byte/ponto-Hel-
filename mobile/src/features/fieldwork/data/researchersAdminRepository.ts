import { collection, doc, getDocs, serverTimestamp, writeBatch, deleteDoc } from "firebase/firestore";
import { getFirebase } from "@/shared/firebase/client";

export type ResearcherRequest = { uid: string; name: string; school: string | null };
export type Researcher = { uid: string; name: string };

/** Liberação do papel de pesquisadora. Só funciona para quem está em admins/. */
export interface ResearchersAdminRepository {
  listRequests(): Promise<ResearcherRequest[]>;
  listResearchers(): Promise<Researcher[]>;
  grant(request: ResearcherRequest, adminUid: string): Promise<void>;
  deny(uid: string): Promise<void>;
  revoke(uid: string): Promise<void>;
}

const db = () => getFirebase().db;
const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, "pt-BR");

export const firestoreResearchersAdminRepository: ResearchersAdminRepository = {
  async listRequests() {
    const snap = await getDocs(collection(db(), "researcherRequests"));
    return snap.docs
      .map((d) => ({ uid: d.id, name: String(d.data().name ?? ""), school: (d.data().school as string | undefined) ?? null }))
      .sort(byName);
  },

  async listResearchers() {
    const snap = await getDocs(collection(db(), "researchers"));
    return snap.docs.map((d) => ({ uid: d.id, name: String(d.data().name ?? "") })).sort(byName);
  },

  /** Cria o papel e apaga o pedido juntos. */
  async grant(request, adminUid) {
    const batch = writeBatch(db());
    batch.set(doc(db(), "researchers", request.uid), { name: request.name, grantedBy: adminUid, createdAt: serverTimestamp() });
    batch.delete(doc(db(), "researcherRequests", request.uid));
    await batch.commit();
  },

  async deny(uid) {
    await deleteDoc(doc(db(), "researcherRequests", uid));
  },

  async revoke(uid) {
    await deleteDoc(doc(db(), "researchers", uid));
  },
};

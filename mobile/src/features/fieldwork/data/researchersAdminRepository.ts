import { collection, doc, getDocs } from "firebase/firestore";
import { apiRequest } from "@/shared/api/client";
import { getFirebase } from "@/shared/firebase/client";

export type ResearcherRequest = { uid: string; name: string; school: string | null };
export type Researcher = { uid: string; name: string };

/** Liberação do papel de pesquisadora. Só funciona para quem está em admins/. */
export interface ResearchersAdminRepository {
  listRequests(): Promise<ResearcherRequest[]>;
  listResearchers(): Promise<Researcher[]>;
  resolveRequest(uid: string, decision: "grant" | "deny"): Promise<void>;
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

  async resolveRequest(uid, decision) {
    await apiRequest(`/api/admin/training/publish?action=researcher-request&id=${encodeURIComponent(uid)}`, {
      method: "POST",
      auth: true,
      body: { decision },
    });
  },

  async revoke(uid) {
    await apiRequest(`/api/admin/training/publish?action=user-update&id=${encodeURIComponent(uid)}`, {
      method: "POST",
      auth: true,
      body: { researcher: false },
    });
  },
};

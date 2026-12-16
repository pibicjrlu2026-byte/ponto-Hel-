import { collection, doc, getDoc, getDocs, limit, orderBy, query, Timestamp, where } from "firebase/firestore";
import type { PointDoc, PointStatus } from "@/features/points/domain/types";
import { apiRequest } from "@/shared/api/client";
import { getFirebase } from "@/shared/firebase/client";
import type { CriterionId } from "../domain/criteria";
import type { Decision, DecisionRecord } from "../domain/decision";

/** Dados do cadastro do ponto, como a equipe confere. */
export type AdminPoint = {
  id: string;
  cnpj: string | null;
  name: string;
  activity: string;
  address: string;
  phone: string;
  hours: string;
  /** null: cadastro sem posição; o ponto não teria como aparecer no mapa. */
  lat: number | null;
  lng: number | null;
  status: PointStatus;
  createdAt: Date | null;
};

/** O que só a equipe vê: CNPJ, quem cadastrou e as decisões anteriores. */
export type AdminPointDetails = { cnpj: string | null; ownerName: string | null; decisions: DecisionRecord[] };

export type DecideInput = { pointId: string; status: Decision; criteria: CriterionId[]; reason: string };

/** Só funciona para quem está em admins/ (as regras do Firestore e a API conferem). */
export interface AdminRepository {
  list(status: PointStatus): Promise<AdminPoint[]>;
  details(pointId: string): Promise<AdminPointDetails>;
  /** Pela API: grava a decisão com o checklist e avisa o estabelecimento. */
  decide(input: DecideInput): Promise<void>;
}

const HISTORY_SIZE = 5;
const toDate = (v: unknown) => (v instanceof Timestamp ? v.toDate() : null);

export function toDecisionRecord(data: Record<string, unknown>): DecisionRecord {
  return {
    status: data.status === "liberado" ? "liberado" : "bloqueado",
    previousStatus: (data.previousStatus as PointStatus | undefined) ?? "pending",
    criteria: Array.isArray(data.criteria) ? data.criteria.map(String) : [],
    reason: typeof data.reason === "string" ? data.reason : null,
    adminName: typeof data.adminName === "string" ? data.adminName : null,
    at: toDate(data.at),
    edit: data.edit === "approved" || data.edit === "rejected" ? data.edit : null,
  };
}

/** Últimas decisões do ponto; a dona também lê (aparece no início do ponto e em "Dados do ponto"). */
export async function loadDecisions(pointId: string, max = HISTORY_SIZE): Promise<DecisionRecord[]> {
  const snap = await getDocs(query(collection(getFirebase().db, "points", pointId, "decisions"), orderBy("at", "desc"), limit(max)));
  return snap.docs.map((d) => toDecisionRecord(d.data()));
}

export const firestoreAdminRepository: AdminRepository = {
  async list(status) {
    const snap = await getDocs(query(collection(getFirebase().db, "points"), where("status", "==", status)));
    return snap.docs.map((d) => {
      const p = d.data() as PointDoc;
      return {
        id: d.id,
        cnpj: typeof p.cnpj === "string" ? p.cnpj : null,
        name: p.name,
        activity: p.activity ?? "",
        address: p.address ?? "",
        phone: p.phone ?? "",
        hours: p.hours ?? "",
        lat: p.lat,
        lng: p.lng,
        status: p.status,
        createdAt: toDate(p.createdAt),
      };
    });
  },

  async details(pointId) {
    const { db } = getFirebase();
    const [point, owner, decisions] = await Promise.all([
      getDoc(doc(db, "points", pointId)).catch(() => null),
      getDoc(doc(db, "users", pointId)).catch(() => null),
      loadDecisions(pointId).catch(() => []),
    ]);
    return {
      cnpj: point?.exists() && typeof point.data().cnpj === "string" ? point.data().cnpj : null,
      ownerName: owner?.exists() ? String(owner.data().name) : null,
      decisions,
    };
  },

  async decide({ pointId, status, criteria, reason }) {
    await apiRequest("/api/admin/points/decide", { method: "POST", auth: true, body: { pointId, status, criteria, reason: reason.trim() || null } });
  },
};

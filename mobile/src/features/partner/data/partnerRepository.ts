import { collection, doc, getDoc, getDocs, limit, orderBy, query } from "firebase/firestore";
import { withTimeout } from "@/shared/async/withTimeout";
import { apiRequest } from "@/shared/api/client";
import { getFirebase } from "@/shared/firebase/client";
import type { PartnerRepository } from "../domain/partnerRepository";
import type { LastDecision, MyPoint, SaveOutcome } from "../domain/pointForm";

/** Sem internet o Firestore web segura a leitura sem responder (issue #178); o tempo-limite devolve o controle à tela. */
export const READ_TIMEOUT_MS = 12_000;

/** Última decisão da equipe (points/{uid}/decisions), lida aqui sem depender da área de admin. */
async function loadLastDecision(uid: string): Promise<LastDecision | null> {
  const snap = await getDocs(query(collection(getFirebase().db, "points", uid, "decisions"), orderBy("at", "desc"), limit(1)));
  const data = snap.docs[0]?.data();
  if (!data) return null;
  return { status: data.status === "liberado" ? "liberado" : "bloqueado", reason: typeof data.reason === "string" ? data.reason : null, editRejected: data.edit === "rejected" };
}

export const firestorePartnerRepository: PartnerRepository = {
  async load(uid) {
    const { db } = getFirebase();
    const [point, lastDecision] = await withTimeout(
      Promise.all([getDoc(doc(db, "points", uid)), loadLastDecision(uid).catch(() => null)]),
      READ_TIMEOUT_MS,
    );
    if (!point.exists()) return null;
    const data = point.data();
    if (Object.keys(data).length === 0) return null;
    const { pendingEdit, ...live } = data;
    return {
      ...(live as Omit<MyPoint, "status" | "cnpj" | "lastDecision" | "pendingEdit">),
      pendingEdit: pendingEdit?.changes ?? null,
      status: data.status === "pending" || data.status === "liberado" || data.status === "bloqueado" ? data.status : "draft",
      cnpj: typeof data.cnpj === "string" ? data.cnpj : null,
      lastDecision,
    };
  },

  /** Pela API, numa gravação só: ponto aprovado não muda no mapa antes de a equipe revisar. */
  async save({ cnpj, ...point }) {
    await apiRequest("/api/me?action=company-document", { method: "POST", auth: true, body: { cnpj: cnpj || null } });
    const { outcome } = await apiRequest<{ outcome: SaveOutcome }>("/api/me?action=company-point", { method: "POST", auth: true, body: point });
    return outcome;
  },
};

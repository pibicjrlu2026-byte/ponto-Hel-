import { collection, deleteField, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, writeBatch, type WithFieldValue } from "firebase/firestore";
import { withTimeout } from "@/shared/async/withTimeout";
import { apiRequest } from "@/shared/api/client";
import { getFirebase } from "@/shared/firebase/client";
import { currentTerritory } from "@/shared/config/territory";
import type { PointDoc } from "@/features/points/domain/types";
import type { PartnerRepository } from "../domain/partnerRepository";
import { saveModeFor, type LastDecision, type MyPoint } from "../domain/pointForm";

/**
 * Sem internet o Firestore web segura a gravação sem responder (issue #178);
 * o tempo-limite devolve o controle à tela. A gravação em lote fica na fila e,
 * se chegar depois, o próximo "Salvar" lê o servidor e segue como edição.
 */
export const READ_TIMEOUT_MS = 12_000;
export const WRITE_TIMEOUT_MS = 15_000;

/** Última decisão da equipe (points/{uid}/decisions), lida aqui sem depender da área de admin. */
async function loadLastDecision(uid: string): Promise<LastDecision | null> {
  const snap = await getDocs(query(collection(getFirebase().db, "points", uid, "decisions"), orderBy("at", "desc"), limit(1)));
  const data = snap.docs[0]?.data();
  if (!data) return null;
  return { status: data.status === "liberado" ? "liberado" : "bloqueado", reason: typeof data.reason === "string" ? data.reason : null };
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
    return {
      ...(data as Omit<MyPoint, "status" | "cnpj" | "lastDecision">),
      status: data.status === "pending" || data.status === "liberado" || data.status === "bloqueado" ? data.status : "draft",
      cnpj: typeof data.cnpj === "string" ? data.cnpj : null,
      lastDecision,
    };
  },

  async resubmit() {
    await apiRequest("/api/me?action=company-resubmit", { method: "POST", auth: true, body: {} });
  },

  /** Cadastro entra como pendente; só um admin libera no mapa (issue #48). O nome é um só: vai para o ponto e para a conta no mesmo lote. */
  async save(uid, input) {
    const { db } = getFirebase();
    const ref = doc(db, "points", uid);
    const current = await withTimeout(getDoc(ref), READ_TIMEOUT_MS);
    const mode = saveModeFor(current.exists() ? (current.data() as PointDoc) : null);
    const data = {
      name: input.name,
      activity: input.activity,
      address: input.address,
      phone: input.phone,
      ...(input.employeeCountRange ? { employeeCountRange: input.employeeCountRange } : {}),
      hours: input.hours,
    };
    const batch = writeBatch(db);
    await apiRequest("/api/me?action=company-document", {
      method: "POST",
      auth: true,
      body: { cnpj: input.cnpj || null },
    });
    if (mode === "create") {
      const created: WithFieldValue<PointDoc & { schedule?: unknown }> = {
        ...data,
        ...(input.schedule ? { schedule: input.schedule } : {}),
        lat: input.lat,
        lng: input.lng,
        territory: currentTerritory().id,
        status: "pending",
        createdAt: serverTimestamp(),
      };
      batch.set(ref, created, { merge: true });
    } else if (mode === "update") {
      batch.update(ref, { ...data, schedule: input.schedule ?? deleteField() });
    }
    batch.update(doc(db, "users", uid), { name: input.name });
    await withTimeout(batch.commit(), WRITE_TIMEOUT_MS);
    return mode;
  },
};

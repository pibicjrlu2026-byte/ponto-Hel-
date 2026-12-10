import { collection, deleteField, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, writeBatch, type WithFieldValue } from "firebase/firestore";
import { withTimeout } from "@/shared/async/withTimeout";
import { getFirebase } from "@/shared/firebase/client";
import { currentTerritory } from "@/shared/config/territory";
import type { PointDoc } from "@/features/points/domain/types";
import type { PartnerRepository } from "../domain/partnerRepository";
import { saveModeFor, type LastDecision, type MyPoint } from "../domain/pointForm";

/** companies/{uid}: privado, só o próprio estabelecimento e admins leem. */
type CompanyDoc = { cnpj: string };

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
    // Falha ao ler o ponto ou o CNPJ rejeita: a tela mostra o erro, nunca um formulário novo.
    const [point, company, lastDecision] = await withTimeout(
      Promise.all([getDoc(doc(db, "points", uid)), getDoc(doc(db, "companies", uid)), loadLastDecision(uid).catch(() => null)]),
      READ_TIMEOUT_MS,
    );
    if (!point.exists()) return null;
    return {
      ...(point.data() as MyPoint),
      cnpj: company.exists() ? (company.data() as CompanyDoc).cnpj : null,
      lastDecision,
    };
  },

  /** Cadastro entra como pendente; só um admin libera no mapa (issue #48). Ponto e CNPJ vão juntos, num lote. */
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
      hours: input.hours,
      lat: input.lat,
      lng: input.lng,
    };
    const batch = writeBatch(db);
    if (mode === "create") {
      const created: WithFieldValue<PointDoc & { schedule?: unknown }> = {
        ...data,
        ...(input.schedule ? { schedule: input.schedule } : {}),
        territory: currentTerritory().id,
        status: "pending",
        createdAt: serverTimestamp(),
      };
      batch.set(ref, created);
    } else if (mode === "update") {
      batch.update(ref, { ...data, schedule: input.schedule ?? deleteField() });
    }
    // Sem CNPJ (cadastro com CPF): não grava companies/{uid}.
    if (input.cnpj) {
      const company: CompanyDoc = { cnpj: input.cnpj };
      batch.set(doc(db, "companies", uid), company);
    }
    await withTimeout(batch.commit(), WRITE_TIMEOUT_MS);
    return mode;
  },
};

import { collection, getDocs, query, where } from "firebase/firestore";
import { getFirebase } from "@/shared/firebase/client";
import { safePointFromDoc, type PointDoc, type SafePoint } from "../domain/types";

/** Pontos aprovados direto do Firestore, que aplica as mesmas regras da API. */
export async function fetchPointsFromFirestore(): Promise<SafePoint[]> {
  const snap = await getDocs(query(collection(getFirebase().db, "points"), where("status", "==", "liberado")));
  return snap.docs.map((d) => safePointFromDoc(d.id, d.data() as PointDoc));
}

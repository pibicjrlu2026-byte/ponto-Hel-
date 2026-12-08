import { collection, getDocs, query, where } from "firebase/firestore";
import { getFirebase } from "@/shared/firebase/client";
import { visibleSafePoint, type PointDoc, type SafePoint } from "../domain/types";

/** Pontos aprovados direto do Firestore, com a mesma regra de formação da API aplicada no aparelho. */
export async function fetchPointsFromFirestore(): Promise<SafePoint[]> {
  const snap = await getDocs(query(collection(getFirebase().db, "points"), where("status", "==", "liberado")));
  const now = Date.now();
  return snap.docs.flatMap((d) => visibleSafePoint(d.id, d.data() as PointDoc, now) ?? []);
}

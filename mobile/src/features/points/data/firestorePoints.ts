import { collection, getDocs, query, where } from "firebase/firestore";
import { getFirebase } from "@/shared/firebase/client";
import { visibleSafePoint, type PointDoc, type SafePoint } from "../domain/types";

/**
 * Pontos aprovados direto do Firestore, com a mesma regra de formação da API aplicada no aparelho.
 * Sem internet o Firestore pode responder com o que tem na memória (às vezes nada):
 * isso não conta como lista nova, para não apagar a guardada no aparelho (issue #75).
 */
export async function fetchPointsFromFirestore(): Promise<SafePoint[]> {
  const snap = await getDocs(query(collection(getFirebase().db, "points"), where("status", "==", "liberado")));
  if (snap.metadata.fromCache) throw new Error("offline");
  const now = Date.now();
  return snap.docs.flatMap((d) => visibleSafePoint(d.id, d.data() as PointDoc, now) ?? []);
}

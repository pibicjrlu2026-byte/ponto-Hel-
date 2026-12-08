import { withFallback } from "@/shared/async/withFallback";
import type { SafePoint } from "../domain/types";
import { fetchPointsFromFirestore } from "./firestorePoints";
import { fetchPointsFromApi } from "./pointsApi";

export type SafePointsSource = () => Promise<SafePoint[]>;

/** Pontos aprovados, sem login (issue #70): primeiro pela API; se ela estiver fora, pelo Firestore. */
export const fetchSafePoints: SafePointsSource = withFallback(fetchPointsFromApi, fetchPointsFromFirestore);

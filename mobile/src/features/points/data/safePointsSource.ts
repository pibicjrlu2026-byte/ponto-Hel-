import { withFallback } from "@/shared/async/withFallback";
import type { SafePointsSource } from "../domain/ports";
import { fetchPointsFromFirestore } from "./firestorePoints";
import { fetchPointsFromApi } from "./pointsApi";

/**
 * Pontos aprovados, sem login (issue #70): primeiro pela API, em volta dela
 * (issue #177); se a API estiver fora, pelo Firestore, ordenados no aparelho.
 */
export const fetchSafePoints: SafePointsSource = withFallback(fetchPointsFromApi, fetchPointsFromFirestore);

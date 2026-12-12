import { useEffect, useState } from "react";
import { reviewSummary } from "@/features/reviews/data/reviewsRepository";

/** Avaliações recebidas pelo ponto; null enquanto carrega ou sem internet. */
export function useReviewSummary(pointId: string | null) {
  const [summary, setSummary] = useState<{ count: number; average: number | null } | null>(null);
  useEffect(() => {
    if (!pointId) return;
    let alive = true;
    reviewSummary(pointId)
      .then((s) => alive && setSummary(s))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [pointId]);
  return summary;
}

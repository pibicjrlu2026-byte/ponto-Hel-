import { useState } from "react";
import type { Rating } from "@/features/reviews/domain/review";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ratingProblem } from "../domain/history";

/** Formulário "Avaliar atendimento": nota de 1 a 5 e comentário opcional. */
export function useServiceRating(alertId: string, rate: (alertId: string, rating: number, comment: string) => Promise<void>, onSaved?: () => void) {
  const [rating, setRating] = useState<Rating | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);

  const save = useGuardedAction(async () => {
    const problem = ratingProblem(rating, comment);
    setError(problem);
    if (problem || rating === null) return;
    try {
      await rate(alertId, rating, comment);
      onSaved?.();
    } catch {
      setError("Não foi possível enviar a avaliação.");
    }
  });

  return { rating, setRating, comment, setComment, error, save };
}

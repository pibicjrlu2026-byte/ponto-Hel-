import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { firestoreReviewsRepository, type ReviewsRepository } from "../data/reviewsRepository";
import { reviewProblem, type Rating } from "../domain/review";

export function usePointReview(pointId: string | undefined, repo: ReviewsRepository = firestoreReviewsRepository) {
  const { user } = useAuth();
  const [rating, setRating] = useState<Rating | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!user || !pointId) return;
    void repo
      .loadMine(pointId, user.uid)
      .then((r) => {
        if (!r) return;
        setRating(r.rating as Rating);
        setComment(r.comment);
      })
      .catch(() => undefined);
  }, [user, pointId, repo]);

  const save = useGuardedAction(async () => {
    if (!user || !pointId) return;
    const problem = reviewProblem(rating);
    setError(problem);
    if (problem || rating === null) return;
    try {
      await repo.save(pointId, user.uid, rating, comment);
      setSaved(true);
    } catch {
      setError("Não foi possível salvar a avaliação.");
    }
  });

  return { signedIn: Boolean(user), rating, setRating, comment, setComment, error, saved, save };
}

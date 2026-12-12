import { average, collection, count, doc, getAggregateFromServer, getDoc, serverTimestamp, setDoc, type WithFieldValue } from "firebase/firestore";
import { getFirebase } from "@/shared/firebase/client";
import { trimmedOrNull } from "@/shared/validation/text";
import { COMMENT_MAX_LENGTH, type MyReview, type Rating } from "../domain/review";

/** points/{pointUid}/reviews/{authorUid}: visível só para quem avaliou, o ponto e admins. */
type ReviewDoc = { rating: Rating; comment?: string; createdAt: Date };

/** Uma avaliação por pessoa e por ponto (issue #5). Não é pública. */
export interface ReviewsRepository {
  loadMine(pointId: string, uid: string): Promise<MyReview | null>;
  save(pointId: string, uid: string, rating: Rating, comment: string): Promise<void>;
}

/** Quantas avaliações o ponto recebeu e a média (só o próprio ponto e admins leem). */
export async function reviewSummary(pointId: string): Promise<{ count: number; average: number | null }> {
  const snap = await getAggregateFromServer(collection(getFirebase().db, "points", pointId, "reviews"), { count: count(), average: average("rating") });
  const d = snap.data();
  return { count: d.count, average: d.average ?? null };
}

const reviewRef = (pointId: string, uid: string) => doc(getFirebase().db, "points", pointId, "reviews", uid);

export const firestoreReviewsRepository: ReviewsRepository = {
  async loadMine(pointId, uid) {
    const snap = await getDoc(reviewRef(pointId, uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return { rating: Number(d.rating), comment: typeof d.comment === "string" ? d.comment : "" };
  },

  async save(pointId, uid, rating, comment) {
    const text = trimmedOrNull(comment, COMMENT_MAX_LENGTH);
    const review: WithFieldValue<ReviewDoc> = { rating, ...(text ? { comment: text } : {}), createdAt: serverTimestamp() };
    await setDoc(reviewRef(pointId, uid), review);
  },
};

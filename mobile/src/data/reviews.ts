import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { getFirebase } from "@/data/firebase";

export type MyReview = { rating: number; comment: string };

/** Avaliação da própria pessoa para um ponto (uma por ponto). */
export async function loadMyReview(pointId: string, uid: string): Promise<MyReview | null> {
  const snap = await getDoc(doc(getFirebase().db, "points", pointId, "reviews", uid));
  if (!snap.exists()) return null;
  const d = snap.data();
  return { rating: Number(d.rating), comment: typeof d.comment === "string" ? d.comment : "" };
}

export async function saveReview(pointId: string, uid: string, rating: number, comment: string): Promise<void> {
  const text = comment.trim().slice(0, 500);
  await setDoc(doc(getFirebase().db, "points", pointId, "reviews", uid), {
    rating: Math.round(rating),
    ...(text ? { comment: text } : {}),
    createdAt: serverTimestamp(),
  });
}

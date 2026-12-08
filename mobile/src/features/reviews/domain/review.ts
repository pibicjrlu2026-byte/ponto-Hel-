export const RATINGS = [1, 2, 3, 4, 5] as const;
export type Rating = (typeof RATINGS)[number];
/** Igual ao limite das regras do Firestore. */
export const COMMENT_MAX_LENGTH = 500;

export type MyReview = { rating: number; comment: string };

export function reviewProblem(rating: number | null): string | null {
  return rating !== null && (RATINGS as readonly number[]).includes(rating) ? null : "Escolha uma nota de 1 a 5.";
}

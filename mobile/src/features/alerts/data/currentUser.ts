import { firebaseConfigured, getFirebase } from "@/shared/firebase/client";

/** uid de quem está com login neste aparelho, ou null (sem Firebase configurado ou sem login). */
export const currentUid = (): string | null => (firebaseConfigured ? (getFirebase().auth.currentUser?.uid ?? null) : null);

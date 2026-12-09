import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { getFirebase } from "@/shared/firebase/client";
import type { SurveyDoc } from "../domain/survey";

export interface SurveyRepository {
  /** Grava a resposta sem uid nem nome (as regras recusam qualquer campo a mais). */
  submit(doc: SurveyDoc): Promise<void>;
}

export const firestoreSurveyRepository: SurveyRepository = {
  async submit(doc) {
    await addDoc(collection(getFirebase().db, "usabilitySurveys"), { ...doc, createdAt: serverTimestamp() });
  },
};

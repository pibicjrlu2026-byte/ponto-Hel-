import { useState } from "react";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { LOGIN_DOCUMENTS, signInProblem } from "../domain/accountTypes";
import { authErrorMessage } from "../domain/authErrors";
import { DocumentId, formatDocument } from "../domain/documentId";
import { useAuth } from "./AuthProvider";

/** Entrar: documento (CPF ou CNPJ) e senha (issue #183). */
export function useSignInForm() {
  const { account, reload } = useAuth();
  const [document, setDocumentRaw] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const setDocument = (value: string) => setDocumentRaw(formatDocument(value, LOGIN_DOCUMENTS));

  const submit = useGuardedAction(async () => {
    const problem = signInProblem(document);
    setError(problem);
    if (problem) return;
    try {
      await account.signIn(DocumentId.parse(document, LOGIN_DOCUMENTS)!, password);
      await reload();
    } catch (e) {
      setError(authErrorMessage(e, "CPF/CNPJ"));
    }
  });

  return { document, setDocument, password, setPassword, error, submit: submit.trigger, submitting: submit.isRunning };
}

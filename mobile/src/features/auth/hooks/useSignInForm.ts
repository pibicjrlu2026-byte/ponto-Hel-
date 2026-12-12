import { useState } from "react";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { LOGIN_DOCUMENTS, signInProblem } from "../domain/accountTypes";
import { authErrorMessage } from "../domain/authErrors";
import { DocumentId, formatDocument } from "../domain/documentId";
import { profileCheck, profileMismatch } from "../domain/profileAccess";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { useAuth } from "./AuthProvider";

/** Entrar: documento (CPF ou CNPJ) e senha (issue #183). Só entra a conta do perfil do aparelho. */
export function useSignInForm() {
  const { account, reload } = useAuth();
  const { mode } = useAppMode();
  const [wrongProfile, setWrongProfile] = useState(false);
  const [document, setDocumentRaw] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const setDocument = (value: string) => setDocumentRaw(formatDocument(value, LOGIN_DOCUMENTS));

  const submit = useGuardedAction(async () => {
    const problem = signInProblem(document);
    setError(problem);
    setWrongProfile(false);
    if (problem) return;
    try {
      // Conta do outro perfil: sai na hora, antes de abrir qualquer tela.
      const mismatch = await profileCheck.run(async () => {
        await account.signIn(DocumentId.parse(document, LOGIN_DOCUMENTS)!, password);
        const uid = account.currentUser()?.uid;
        const profile = uid ? await account.loadProfile(uid).catch(() => null) : null;
        const problem = profileMismatch(mode, profile?.role ?? null);
        if (problem) await account.signOut().catch(() => undefined);
        return problem;
      });
      if (mismatch) {
        setPassword("");
        setWrongProfile(true);
        setError(mismatch);
        return;
      }
      await reload();
    } catch (e) {
      setError(authErrorMessage(e, "CPF/CNPJ"));
    }
  });

  return { document, setDocument, password, setPassword, error, wrongProfile, submit: submit.trigger, submitting: submit.isRunning };
}

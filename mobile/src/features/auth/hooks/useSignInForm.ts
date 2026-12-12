import { useState } from "react";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { LOGIN_DOCUMENTS, signInProblem } from "../domain/accountTypes";
import { authErrorMessage } from "../domain/authErrors";
import { DocumentId, formatDocument } from "../domain/documentId";
import { profileCheck, profileMismatch } from "../domain/profileAccess";
import type { AppMode } from "@/features/onboarding/domain/appMode";
import { useAuth } from "./AuthProvider";

export const CHOOSE_PROFILE = "Escolha antes: usuária ou estabelecimento.";

/**
 * Entrar: documento (CPF ou CNPJ) e senha (issue #183). Sempre pergunta antes
 * se quem entra é usuária ou estabelecimento; só entra a conta do perfil escolhido.
 */
export function useSignInForm() {
  const { account, reload } = useAuth();
  const [profile, setProfile] = useState<AppMode | null>(null);
  const [document, setDocumentRaw] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const setDocument = (value: string) => setDocumentRaw(formatDocument(value, LOGIN_DOCUMENTS));

  const submit = useGuardedAction(async () => {
    const problem = profile ? signInProblem(document) : CHOOSE_PROFILE;
    setError(problem);
    if (problem || !profile) return;
    try {
      // Conta do outro perfil: sai na hora, antes de abrir qualquer tela.
      const mismatch = await profileCheck.run(async () => {
        await account.signIn(DocumentId.parse(document, LOGIN_DOCUMENTS)!, password);
        const uid = account.currentUser()?.uid;
        const loaded = uid ? await account.loadProfile(uid).catch(() => null) : null;
        const problem = profileMismatch(profile, loaded?.role ?? null);
        if (problem) await account.signOut().catch(() => undefined);
        return problem;
      });
      if (mismatch) {
        setPassword("");
        setError(mismatch);
        return;
      }
      await reload();
    } catch (e) {
      setError(authErrorMessage(e, "CPF/CNPJ"));
    }
  });

  return { profile, setProfile: (m: AppMode) => { setProfile(m); setError(null); }, document, setDocument, password, setPassword, error, submit: submit.trigger, submitting: submit.isRunning };
}

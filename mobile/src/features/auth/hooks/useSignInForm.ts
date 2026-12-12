import { useState } from "react";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { loginDocuments, signInProblem } from "../domain/accountTypes";
import { authErrorMessage } from "../domain/authErrors";
import { DocumentId, formatDocument } from "../domain/documentId";
import { profileCheck, profileMismatch, type SignInProfile } from "../domain/profileAccess";
import { researcherStore } from "@/features/fieldwork/data/researcherStore";
import type { Role } from "../domain/types";
import { useAuth } from "./AuthProvider";

export const CHOOSE_PROFILE = "Escolha antes quem vai entrar.";

/** Equipe do projeto entra com a conta pessoal: mesmos documentos da usuária. */
const roleOf = (p: SignInProfile | null): Role | null => (p === "team" ? "user" : p);

/**
 * Entrar: documento (CPF ou CNPJ) e senha (issue #183). Sempre pergunta antes
 * se quem entra é usuária ou estabelecimento; só entra a conta do perfil escolhido.
 */
export function useSignInForm() {
  const { account, reload } = useAuth();
  const [profile, setProfile] = useState<SignInProfile | null>(null);
  const [document, setDocumentRaw] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Usuária: só CPF. CNPJ só no perfil Estabelecimento.
  const documents = loginDocuments(roleOf(profile));
  const setDocument = (value: string) => setDocumentRaw(formatDocument(value, documents));

  const submit = useGuardedAction(async () => {
    const problem = profile ? signInProblem(document, documents) : CHOOSE_PROFILE;
    setError(problem);
    if (problem || !profile) return;
    try {
      // Conta do outro perfil: sai na hora, antes de abrir qualquer tela.
      const mismatch = await profileCheck.run(async () => {
        await account.signIn(DocumentId.parse(document, documents)!, password);
        const uid = account.currentUser()?.uid;
        const loaded = uid ? await account.loadProfile(uid).catch(() => null) : null;
        // Conta pessoal: confere se é da equipe (pesquisadora ou admin). Sem rede, não recusa.
        let team = false;
        if (uid && loaded?.role === "user") {
          const [research, admin] = await Promise.all([
            // Carregado só aqui: o Entrar não puxa o Firestore da coleta ao abrir.
            import("@/features/fieldwork/data/fieldworkRepository").then((m) => m.firestoreFieldworkRepository.status(uid)).catch(() => null),
            account.isAdmin(uid).catch(() => false),
          ]);
          if (research) researcherStore.set(uid, research);
          team = admin || research === "researcher";
        }
        const problem = profileMismatch(profile, loaded?.role ?? null, team);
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
      setError(authErrorMessage(e, documents.length > 1 ? "CNPJ/CPF" : "CPF"));
    }
  });

  const chooseProfile = (m: SignInProfile) => {
    setProfile(m);
    setError(null);
    // Ao trocar de perfil, o número já digitado ganha a máscara do novo perfil.
    setDocumentRaw((d) => formatDocument(d, loginDocuments(roleOf(m))));
  };

  return { profile, setProfile: chooseProfile, documents, document, setDocument, password, setPassword, error, submit: submit.trigger, submitting: submit.isRunning };
}

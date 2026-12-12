import { useState } from "react";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { loginDocuments, signInProblem } from "../domain/accountTypes";
import { ADMIN_LOGIN_MAX_LENGTH, looksLikeLogin, parseAdminLogin } from "../domain/adminLogin";
import { authErrorMessage } from "../domain/authErrors";
import { DocumentId, formatDocument } from "../domain/documentId";
import { profileCheck, profileMismatch, type SignInProfile } from "../domain/profileAccess";
import { signInIntent } from "../domain/signInIntent";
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
  const [profile, setProfile] = useState<SignInProfile | null>(() => signInIntent.get());
  const [document, setDocumentRaw] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Usuária: só CPF. CNPJ só no perfil Estabelecimento.
  const documents = loginDocuments(roleOf(profile));
  // Equipe: CPF ou, para a conta só de administração, um login de letras.
  const byLogin = profile === "team" && looksLikeLogin(document);
  const setDocument = (value: string) =>
    setDocumentRaw(profile === "team" && looksLikeLogin(value) ? value.replace(/\s/g, "").toLowerCase().slice(0, ADMIN_LOGIN_MAX_LENGTH) : formatDocument(value, documents));

  const submit = useGuardedAction(async () => {
    const login = byLogin ? parseAdminLogin(document) : null;
    const problem = !profile ? CHOOSE_PROFILE : byLogin ? (login ? null : "Login inválido. Use letras e números, sem espaço.") : signInProblem(document, documents);
    setError(problem);
    if (problem || !profile) return;
    try {
      // Conta do outro perfil: sai na hora, antes de abrir qualquer tela.
      const mismatch = await profileCheck.run(async () => {
        if (login) await account.signInWithLogin(login, password);
        else await account.signIn(DocumentId.parse(document, documents)!, password);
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
      setError(authErrorMessage(e, byLogin ? "Login" : documents.length > 1 ? "CNPJ/CPF" : "CPF"));
    }
  });

  const chooseProfile = (m: SignInProfile) => {
    setProfile(m);
    setError(null);
    // Ao trocar de perfil, o número já digitado ganha a máscara do novo perfil.
    setDocumentRaw((d) => (m === "team" && looksLikeLogin(d) ? d : formatDocument(d, loginDocuments(roleOf(m)))));
  };

  return { profile, setProfile: chooseProfile, documents, byLogin, document, setDocument, password, setPassword, error, submit: submit.trigger, submitting: submit.isRunning };
}

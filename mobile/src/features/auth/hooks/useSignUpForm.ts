import { useState } from "react";
import { fieldworkApi } from "@/features/fieldwork/data/fieldworkApi";
import { researcherStore } from "@/features/fieldwork/data/researcherStore";
import { roleCache } from "@/features/fieldwork/data/roleCache";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { ApiError } from "@/shared/api/client";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { apiEmailVerifier, signupEmailMemory } from "../data/apiEmailVerifier";
import { ACCOUNT_TYPES, emptySignUp, signUpProblem, signUpProfiles, type SignUpForm, type SignUpProfile } from "../domain/accountTypes";
import { authErrorMessage } from "../domain/authErrors";
import { DocumentId, formatDocument } from "../domain/documentId";
import { normalizeEmail } from "../domain/email";
import type { EmailVerifier } from "../domain/emailVerification";
import { signInIntent } from "../domain/signInIntent";
import { useAuth } from "./AuthProvider";

export const BAD_TEAM_CODE = "Código de pesquisadora inválido ou não informado.";

/**
 * Criar conta (issue #183). Usuária, estabelecimento ou "Sou pesquisadora":
 * a pesquisadora é uma conta pessoal sem disfarce e precisa do código da
 * equipe, conferido antes de criar a conta. Código errado ou vazio: não cria
 * e pergunta se quer uma conta de usuária comum (essa tem disfarce).
 */
export function useSignUpForm(verifier: EmailVerifier = apiEmailVerifier) {
  const { account, reload } = useAuth();
  const { mode, chooseMode } = useAppMode();
  const profiles = signUpProfiles(mode);
  const [profile, setProfile] = useState<SignUpProfile>(() => {
    const wanted = signInIntent.get() === "team" ? "team" : (mode ?? "user");
    return profiles.includes(wanted) ? wanted : profiles[0]!;
  });
  const [form, setForm] = useState<SignUpForm>(() => emptySignUp(profile === "company" ? "company" : "user"));
  const [teamCode, setTeamCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  /** Código da equipe recusado: pergunta se quer criar conta de usuária. */
  const [offerUser, setOfferUser] = useState(false);
  const type = ACCOUNT_TYPES[form.role];

  const update = <K extends keyof SignUpForm>(key: K, value: SignUpForm[K]) =>
    setForm((f) => ({ ...f, [key]: key === "document" ? formatDocument(String(value), ACCOUNT_TYPES[f.role].documents) : value }));

  const chooseProfile = (p: SignUpProfile) => {
    const role = p === "company" ? "company" : "user";
    setError(null);
    setProfile(p);
    setForm((f) => ({ ...f, role, document: formatDocument(f.document, ACCOUNT_TYPES[role].documents) }));
  };

  /** Aceitou virar usuária comum: o disfarce vem antes (o aparelho pede o código da calculadora). */
  const becomeUser = () => {
    setOfferUser(false);
    setError(null);
    signInIntent.set(null);
    chooseProfile("user");
    if (mode !== "user") void chooseMode("user");
  };

  const submit = useGuardedAction(async () => {
    const problem = signUpProblem(form);
    setError(problem);
    if (problem) return;
    if (profile === "team") {
      let valid = false;
      if (teamCode.trim()) {
        try {
          valid = await fieldworkApi.checkCode(teamCode);
        } catch (e) {
          setError(e instanceof ApiError && e.status === 429 ? "Muitas tentativas. Espere 15 minutos." : "Sem conexão para conferir o código. Tente de novo.");
          return;
        }
      }
      if (!valid) {
        setError(BAD_TEAM_CODE);
        setOfferUser(true);
        return;
      }
    }
    try {
      await account.signUp({ name: form.name, role: form.role, password: form.password, document: DocumentId.parse(form.document, type.documents)! });
    } catch (e) {
      setError(authErrorMessage(e));
      return;
    }
    if (profile === "team") {
      const uid = account.currentUser()?.uid;
      try {
        await fieldworkApi.redeemCode(teamCode);
        if (uid) {
          researcherStore.set(uid, "researcher");
          await roleCache.write(uid, "researcher");
        }
      } catch {
        // Conta criada como pessoal: dá para virar pesquisadora depois, em Conta → Outros acessos.
        setError("Conta criada, mas o código não foi aceito agora. Entre na Conta → Acessar como pesquisadora.");
      }
    }
    if (type.requiresVerifiedEmail) {
      const email = normalizeEmail(form.email);
      signupEmailMemory.set(email);
      await verifier.send(email).catch(() => undefined);
    }
    await reload();
  });

  return {
    form,
    type,
    profile,
    profiles,
    teamCode,
    setTeamCode,
    update,
    chooseProfile,
    offerUser,
    becomeUser,
    keepTrying: () => setOfferUser(false),
    error,
    submit: submit.trigger,
    submitting: submit.isRunning,
  };
}

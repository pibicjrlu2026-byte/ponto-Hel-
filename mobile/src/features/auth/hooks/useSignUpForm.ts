import { useState } from "react";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { apiEmailVerifier, signupEmailMemory } from "../data/apiEmailVerifier";
import { ACCOUNT_TYPES, emptySignUp, signUpProblem, signUpProfiles, type SignUpForm, type SignUpProfile } from "../domain/accountTypes";
import { authErrorMessage } from "../domain/authErrors";
import { DocumentId, formatDocument } from "../domain/documentId";
import { normalizeEmail } from "../domain/email";
import type { EmailVerifier } from "../domain/emailVerification";
import { useAuth } from "./AuthProvider";

/**
 * Criar uma conta pessoal ou de estabelecimento. Acesso de pesquisadora é
 * concedido depois, em Minha conta, sem criar um terceiro perfil.
 */
export function useSignUpForm(verifier: EmailVerifier = apiEmailVerifier) {
  const { account, reload } = useAuth();
  const { mode } = useAppMode();
  const profiles = signUpProfiles(mode);
  const [profile, setProfile] = useState<SignUpProfile>(() => {
    const wanted = mode ?? "user";
    return profiles.includes(wanted) ? wanted : profiles[0]!;
  });
  const [form, setForm] = useState<SignUpForm>(() => emptySignUp(profile === "company" ? "company" : "user"));
  const [error, setError] = useState<string | null>(null);
  const type = ACCOUNT_TYPES[form.role];

  const update = <K extends keyof SignUpForm>(key: K, value: SignUpForm[K]) =>
    setForm((f) => ({ ...f, [key]: key === "document" ? formatDocument(String(value), ACCOUNT_TYPES[f.role].documents) : value }));

  const chooseProfile = (p: SignUpProfile) => {
    setError(null);
    setProfile(p);
    setForm((f) => ({ ...f, role: p, document: formatDocument(f.document, ACCOUNT_TYPES[p].documents) }));
  };

  const submit = useGuardedAction(async () => {
    const problem = signUpProblem(form);
    setError(problem);
    if (problem) return;
    try {
      await account.signUp({
        name: form.name,
        role: form.role,
        password: form.password,
        document: DocumentId.parse(form.document, type.documents)!,
        consent: form.consent,
        ...(form.role === "user" && form.researcherCode.trim() ? { researcherCode: form.researcherCode.trim() } : {}),
        ...(form.role === "user" && form.adminInviteCode.trim() ? { adminInviteCode: form.adminInviteCode.trim() } : {}),
      });
    } catch (e) {
      setError(authErrorMessage(e));
      return;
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
    update,
    chooseProfile,
    error,
    submit: submit.trigger,
    submitting: submit.isRunning,
  };
}

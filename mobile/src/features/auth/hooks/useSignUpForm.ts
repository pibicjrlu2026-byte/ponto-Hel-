import { useState } from "react";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { apiEmailVerifier, signupEmailMemory } from "../data/apiEmailVerifier";
import { ACCOUNT_TYPES, emptySignUp, signUpProblem, type SignUpForm } from "../domain/accountTypes";
import { authErrorMessage } from "../domain/authErrors";
import { DocumentId, formatDocument } from "../domain/documentId";
import { normalizeEmail } from "../domain/email";
import type { EmailVerifier } from "../domain/emailVerification";
import type { Role } from "../domain/types";
import { useAuth } from "./AuthProvider";

/**
 * Criar conta (issue #183). O tipo é o escolhido no primeiro acesso; a escolha
 * só aparece se o celular ainda não tem modo. Estabelecimento: depois de criar, o código vai para o e-mail
 * (issue #181); se o envio falhar, a tela "Confirme seu e-mail" deixa reenviar.
 */
export function useSignUpForm(verifier: EmailVerifier = apiEmailVerifier) {
  const { account, reload } = useAuth();
  const { mode } = useAppMode();
  const [form, setForm] = useState<SignUpForm>(() => emptySignUp(mode ?? "user"));
  const [error, setError] = useState<string | null>(null);
  const type = ACCOUNT_TYPES[form.role];

  const update = <K extends keyof SignUpForm>(key: K, value: SignUpForm[K]) =>
    setForm((f) => ({ ...f, [key]: key === "document" ? formatDocument(String(value), ACCOUNT_TYPES[f.role].documents) : value }));

  const chooseRole = (role: Role) => {
    setError(null);
    setForm((f) => ({ ...f, role, document: formatDocument(f.document, ACCOUNT_TYPES[role].documents) }));
  };

  const submit = useGuardedAction(async () => {
    const problem = signUpProblem(form);
    setError(problem);
    if (problem) return;
    try {
      await account.signUp({ name: form.name, role: form.role, password: form.password, document: DocumentId.parse(form.document, type.documents)! });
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

  return { form, type, update, chooseRole, error, submit: submit.trigger, submitting: submit.isRunning };
}

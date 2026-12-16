import { useState } from "react";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { showAlert } from "@/shared/ui/appAlert";
import { apiEmailVerifier, signupEmailMemory } from "../data/apiEmailVerifier";
import { ACCOUNT_TYPES, emptySignUp, signUpProblem, type SignUpForm } from "../domain/accountTypes";
import { authErrorMessage } from "../domain/authErrors";
import { DocumentId, formatDocument } from "../domain/documentId";
import { normalizeEmail } from "../domain/email";
import type { EmailVerifier } from "../domain/emailVerification";
import type { Role } from "../domain/types";
import { useAuth } from "./AuthProvider";

/** O documento já tinha conta: entra nela e diz, em vez de fingir que criou outra. */
export const EXISTING_ACCOUNT = {
  title: "Você já tinha uma conta",
  message: "Esse documento já tem cadastro com essa senha. Entramos na sua conta; os dados digitados agora não foram usados.",
  withCode: "Esse documento já tem cadastro com essa senha. Entramos na sua conta, mas o código não foi usado: digite-o em Perfil, em Outros acessos.",
} as const;

/**
 * Criar conta: primeiro o tipo, depois os dados. Um código só, e o servidor
 * reconhece se ele é de pesquisadora ou da administração.
 */
export function useSignUpForm(verifier: EmailVerifier = apiEmailVerifier, onDone?: () => void) {
  const { account, reload } = useAuth();
  // Primeiro passo: nenhum tipo vem marcado.
  const [chosen, setChosen] = useState(false);
  const [form, setForm] = useState<SignUpForm>(() => emptySignUp());
  const [error, setError] = useState<string | null>(null);
  const type = ACCOUNT_TYPES[form.role];

  const update = <K extends keyof SignUpForm>(key: K, value: SignUpForm[K]) =>
    setForm((f) => ({ ...f, [key]: key === "document" ? formatDocument(String(value), ACCOUNT_TYPES[f.role].documents) : value }));

  const chooseType = (role: Role) => {
    setError(null);
    setChosen(true);
    setForm((f) => ({ ...f, role, document: formatDocument(f.document, ACCOUNT_TYPES[role].documents) }));
  };
  const changeType = () => {
    setError(null);
    setChosen(false);
  };

  const submit = useGuardedAction(async () => {
    const problem = signUpProblem(form);
    setError(problem);
    if (problem) return;
    const accessCode = form.role === "user" && form.hasCode ? form.accessCode.trim() : "";
    let outcome: "created" | "existing";
    try {
      outcome = await account.signUp({
        name: form.name,
        role: form.role,
        password: form.password,
        document: DocumentId.parse(form.document, type.documents)!,
        consent: form.consent,
        ...(form.role === "company" ? { address: form.address.trim() } : {}),
        ...(accessCode ? { accessCode } : {}),
      });
    } catch (e) {
      setError(authErrorMessage(e));
      return;
    }
    if (outcome === "existing") showAlert(EXISTING_ACCOUNT.title, accessCode ? EXISTING_ACCOUNT.withCode : EXISTING_ACCOUNT.message);
    else if (type.requiresVerifiedEmail) {
      const email = normalizeEmail(form.email);
      signupEmailMemory.set(email);
      await verifier.send(email).catch(() => undefined);
    }
    await reload();
    onDone?.();
  });

  return {
    form,
    type,
    chosen,
    update,
    chooseType,
    changeType,
    error,
    submit: submit.trigger,
    submitting: submit.isRunning,
  };
}

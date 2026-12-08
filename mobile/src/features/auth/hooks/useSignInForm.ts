import { useState } from "react";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { authErrorMessage } from "../domain/authErrors";
import { formatCpf } from "../domain/cpf";
import { credentialsProblem, emptyCredentials, type CredentialsForm } from "../domain/credentials";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { useAuth } from "./AuthProvider";

/** Estado e envio do formulário único de entrar/criar conta (usuária ou estabelecimento). */
export function useSignInForm() {
  const { account, reload } = useAuth();
  const { mode } = useAppMode();
  // Ao criar conta, já vem marcado o tipo escolhido no tour do primeiro acesso.
  const [form, setForm] = useState<CredentialsForm>(() => ({ ...emptyCredentials, role: mode ?? emptyCredentials.role }));
  const [error, setError] = useState<string | null>(null);

  const update = <K extends keyof CredentialsForm>(key: K, value: CredentialsForm[K]) =>
    setForm((f) => ({ ...f, [key]: key === "cpf" ? formatCpf(String(value)) : value }));

  const toggleMode = () => {
    setError(null);
    setForm((f) => ({ ...f, mode: f.mode === "login" ? "signup" : "login" }));
  };

  const submit = useGuardedAction(async () => {
    const problem = credentialsProblem(form);
    setError(problem);
    if (problem) return;
    try {
      if (form.mode === "signup") await account.signUp(form);
      else await account.signIn(form.cpf, form.password);
      await reload();
    } catch (e) {
      setError(authErrorMessage(e));
    }
  });

  return { form, update, toggleMode, error, submit: submit.trigger, submitting: submit.isRunning };
}

import { useState } from "react";
import { formatCpf } from "@/features/auth/domain/cpf";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { confirmDeviceAccount, NoDeviceAccountError } from "../data/deviceAccount";
import type { LockService } from "../domain/lockService";
import { restartErrorMessage, restartProblem } from "../domain/restart";
import { useLockService } from "./LockServiceContext";

type Options = { confirm?: (cpf: string, password: string) => Promise<void>; lock?: LockService };

/**
 * Esqueceu o código (issue #144): CPF e senha da conta deste celular apagam o
 * código antigo e levam direto à criação de outro, sem o tour com a marca.
 */
export function useRestartWithAccount(onRestart: () => void, { confirm = confirmDeviceAccount, lock }: Options = {}) {
  const fromContext = useLockService();
  const service = lock ?? fromContext;
  const [cpf, setCpfRaw] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = useGuardedAction(async () => {
    const problem = restartProblem(cpf, password);
    setError(problem);
    if (problem) return;
    try {
      await confirm(cpf, password);
      await service.reset();
      onRestart();
    } catch (e) {
      setError(restartErrorMessage(e, e instanceof NoDeviceAccountError));
    }
  });

  return {
    cpf,
    setCpf: (v: string) => setCpfRaw(formatCpf(v)),
    password,
    setPassword,
    error,
    submit: submit.trigger,
    submitting: submit.isRunning,
  };
}

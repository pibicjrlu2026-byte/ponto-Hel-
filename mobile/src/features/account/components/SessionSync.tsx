import { useEffect } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { sessionsRepository } from "../data/sessionsRepository";
import { useAccountActions } from "../hooks/useAccountActions";

/** Registra o acesso ao abrir o app e sai da conta se ela foi encerrada em outro aparelho. */
export function SessionSync() {
  const { user, verified } = useAuth();
  const { logout } = useAccountActions();
  const uid = verified ? user?.uid : undefined;
  const { trigger } = logout;
  useEffect(() => {
    if (!uid) return;
    // Sem internet ou API fora do ar nunca derruba a sessão.
    void sessionsRepository.touch().then((active) => (active ? undefined : trigger()), () => undefined);
  }, [uid, trigger]);
  return null;
}

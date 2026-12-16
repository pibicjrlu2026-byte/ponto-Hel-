import { useRouter } from "expo-router";
import { useState } from "react";
import { pendingHelpStore } from "@/features/alerts/data/pendingHelpStore";
import { activeHelpStore, finishedHelpStore } from "@/features/alerts/domain/activeHelp";
import { cancelHelp } from "@/features/alerts/useCases/helpService";
import { stopTracking } from "@/features/alerts/useCases/tracking";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { forgetAlertReceiver } from "@/features/notifications/data/alertChannels";
import { unregisterPush } from "@/features/notifications/data/push";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { sessionsRepository } from "../data/sessionsRepository";
import { accountActionError, HISTORY_CLEARED } from "../domain/accountMessages";

/**
 * Sair, excluir a conta e limpar o histórico (issue #147): param o trajeto e o
 * push antes de encerrar a sessão.
 */
export function useAccountActions() {
  const router = useRouter();
  const { account, user } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const stopSharing = async () => {
    await stopTracking();
    activeHelpStore.set(null);
    // O cartão de avaliação diz onde ela foi atendida: não pode ficar para quem pegar o aparelho.
    finishedHelpStore.set(null);
    // Alerta que ainda não saiu também some do aparelho (issue #75).
    await pendingHelpStore.clear();
  };

  const logout = useGuardedAction(async () => {
    // O alerta em andamento acaba junto: sem a conta, ninguém mais poderia encerrá-lo.
    const active = activeHelpStore.get();
    if (active && user) await cancelHelp(user.uid, active).catch(() => undefined);
    // Nada aqui pode prender a pessoa na conta (sem rede, o push e o registro do aparelho falham).
    await stopSharing().catch(() => undefined);
    await unregisterPush().catch(() => undefined);
    await sessionsRepository.close().catch(() => undefined);
    await sessionsRepository.forget().catch(() => undefined);
    await account.signOut();
    router.replace("/");
  });

  const remove = useGuardedAction(async () => {
    setError(null);
    try {
      // Primeiro o servidor: se ele falhar, o alerta em andamento continua valendo.
      await account.deleteAccount();
      await stopSharing().catch(() => undefined);
      await sessionsRepository.forget().catch(() => undefined);
      await forgetAlertReceiver().catch(() => undefined);
      router.replace("/");
    } catch (e) {
      setError(accountActionError(e));
    }
  });

  const clearHistory = useGuardedAction(async () => {
    setError(null);
    setNotice(null);
    try {
      await account.clearHistory();
      await stopSharing().catch(() => undefined);
      setNotice(HISTORY_CLEARED);
    } catch (e) {
      setError(accountActionError(e));
    }
  });

  return { logout, remove, clearHistory, error, notice };
}

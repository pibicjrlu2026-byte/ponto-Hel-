import { useRouter } from "expo-router";
import { useState } from "react";
import { pendingHelpStore } from "@/features/alerts/data/pendingHelpStore";
import { activeHelpStore } from "@/features/alerts/domain/activeHelp";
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
  const { account } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const stopSharing = async () => {
    await stopTracking();
    activeHelpStore.set(null);
    // Alerta que ainda não saiu também some do aparelho (issue #75).
    await pendingHelpStore.clear();
  };

  const logout = useGuardedAction(async () => {
    await stopSharing();
    await unregisterPush();
    await sessionsRepository.forget();
    await account.signOut();
    router.replace("/");
  });

  const remove = useGuardedAction(async () => {
    setError(null);
    try {
      await stopSharing();
      await account.deleteAccount();
      await sessionsRepository.forget();
      await forgetAlertReceiver();
      router.replace("/");
    } catch (e) {
      setError(accountActionError(e));
    }
  });

  const clearHistory = useGuardedAction(async () => {
    setError(null);
    setNotice(null);
    try {
      await stopSharing();
      await account.clearHistory();
      setNotice(HISTORY_CLEARED);
    } catch (e) {
      setError(accountActionError(e));
    }
  });

  return { logout, remove, clearHistory, error, notice };
}

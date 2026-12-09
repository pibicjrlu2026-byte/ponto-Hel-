import { useRouter } from "expo-router";
import { useState } from "react";
import { pendingHelpStore } from "@/features/alerts/data/pendingHelpStore";
import { activeHelpStore } from "@/features/alerts/domain/activeHelp";
import { stopTracking } from "@/features/alerts/useCases/tracking";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { forgetAlertReceiver } from "@/features/notifications/data/alertChannels";
import { unregisterPush } from "@/features/notifications/data/push";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { confirmDialog } from "@/shared/ui/confirm";
import { accountActionError, CLEAR_HISTORY_CONFIRM, DELETE_CONFIRM, HISTORY_CLEARED } from "../domain/accountMessages";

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
    await account.signOut();
    router.replace("/");
  });

  const remove = useGuardedAction(async () => {
    if (!(await confirmDialog(DELETE_CONFIRM))) return;
    setError(null);
    try {
      await stopSharing();
      await account.deleteAccount();
      await forgetAlertReceiver();
      router.replace("/");
    } catch (e) {
      setError(accountActionError(e));
    }
  });

  const clearHistory = useGuardedAction(async () => {
    if (!(await confirmDialog(CLEAR_HISTORY_CONFIRM))) return;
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

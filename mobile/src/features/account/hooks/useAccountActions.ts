import { useRouter } from "expo-router";
import { useState } from "react";
import { stopTracking } from "@/features/alerts/useCases/tracking";
import { authErrorMessage } from "@/features/auth/domain/authErrors";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { unregisterPush } from "@/features/notifications/data/push";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { confirmDialog } from "@/shared/ui/confirm";

/** Sair e excluir a conta: param o trajeto e o push antes de encerrar a sessão. */
export function useAccountActions() {
  const router = useRouter();
  const { account } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const logout = useGuardedAction(async () => {
    await stopTracking();
    await unregisterPush();
    await account.signOut();
    router.replace("/");
  });

  const remove = useGuardedAction(async () => {
    const ok = await confirmDialog({
      title: "Excluir conta?",
      message: "Seus dados e contatos serão apagados. Isso não pode ser desfeito.",
      confirmLabel: "Excluir",
    });
    if (!ok) return;
    try {
      await account.deleteAccount();
      router.replace("/");
    } catch (e) {
      setError(authErrorMessage(e));
    }
  });

  return { logout, remove, error };
}

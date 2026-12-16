import { useSyncExternalStore } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { announce } from "@/shared/a11y/announce";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { useNow } from "@/shared/hooks/useNow";
import { showAlert } from "@/shared/ui/appAlert";
import { confirmDialog } from "@/shared/ui/confirm";
import { activeHelpStore, finishedFrom, finishedHelpStore, isHelpActive, type ActiveHelp } from "../domain/activeHelp";
import { CANCEL_CONFIRM, cancelNotice } from "../domain/helpMessages";
import { cancelHelp } from "../useCases/helpService";

const CHECK_MS = 30_000;

/**
 * Pedido de ajuda em andamento; null depois dos 30 min do trajeto ou ao cancelar.
 * cancel: "Cancelar alerta / estou bem" (issue #146), em um toque e uma confirmação.
 */
export function useActiveHelp() {
  const { user } = useAuth();
  const help = useSyncExternalStore(activeHelpStore.subscribe, activeHelpStore.get);
  const now = useNow(CHECK_MS, help !== null);

  const cancel = useGuardedAction(async () => {
    const current = activeHelpStore.get();
    if (!current || !user) return;
    if (!(await confirmDialog(CANCEL_CONFIRM))) return;
    const result = await cancelHelp(user.uid, current);
    activeHelpStore.set(null);
    finishedHelpStore.set(finishedFrom(current));
    const notice = cancelNotice(result);
    announce(notice.title);
    showAlert(notice.title, notice.message);
  });

  // "Estou em segurança" no ponto: encerra sem perguntar de novo e abre a avaliação.
  const finish = useGuardedAction(async () => {
    const current = activeHelpStore.get();
    if (!current || !user) return;
    await cancelHelp(user.uid, current);
    activeHelpStore.set(null);
    finishedHelpStore.set(finishedFrom(current));
    announce("Alerta encerrado. Que bom que você está segura.");
  });

  const active: ActiveHelp | null = isHelpActive(help, now) ? help : null;
  return { help: active, cancel: cancel.trigger, cancelling: cancel.isRunning, finish: finish.trigger, finishing: finish.isRunning };
}

import { useState, useSyncExternalStore } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { announce } from "@/shared/a11y/announce";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { showAlert } from "@/shared/ui/appAlert";
import { confirmDialog } from "@/shared/ui/confirm";
import { pendingHelpStore } from "../data/pendingHelpStore";
import { activeHelpStore } from "../domain/activeHelp";
import { CANCEL_PENDING_CONFIRM, PENDING_CANCELLED } from "../domain/pendingHelp";
import { cancelHelp, helpQueue } from "../useCases/helpService";

export const STILL_OFFLINE = "Ainda sem conexão. Vamos continuar tentando.";

/**
 * Pedido que ainda não saiu (issue #75): o cartão mostra, deixa tentar agora
 * e cancelar. Cancelar apaga o pedido do aparelho e encerra o que o Firestore
 * ainda conseguir entregar da tentativa anterior.
 */
export function usePendingHelp() {
  const { user } = useAuth();
  const pending = useSyncExternalStore(pendingHelpStore.subscribe, pendingHelpStore.get);
  const [note, setNote] = useState<string | null>(null);

  const retry = useGuardedAction(async () => {
    setNote(null);
    const outcome = await helpQueue.flush();
    if (outcome === "pending" || outcome === "waiting") {
      setNote(STILL_OFFLINE);
      announce(STILL_OFFLINE);
    }
  });

  const cancel = useGuardedAction(async () => {
    if (!(await confirmDialog(CANCEL_PENDING_CONFIRM))) return;
    const dropped = await helpQueue.discard();
    setNote(null);
    announce(PENDING_CANCELLED.title);
    showAlert(PENDING_CANCELLED.title, PENDING_CANCELLED.message);
    if (!dropped) return;
    if (activeHelpStore.get()?.key === dropped.key) activeHelpStore.set(null);
    // A tentativa anterior pode ter ficado na memória do Firestore: encerra pelo mesmo pedido.
    if (user) void cancelHelp(user.uid, { key: dropped.key, pointId: dropped.pointId }).catch(() => undefined);
  });

  return { pending, note, retry: retry.trigger, retrying: retry.isRunning, cancel: cancel.trigger, cancelling: cancel.isRunning };
}

import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { announce } from "@/shared/a11y/announce";
import { apiAlertHistoryRepository } from "../data/alertHistoryRepository";
import { firestoreAlertsRepository, type AlertsRepository } from "../data/alertsRepository";
import { activeHelpFromHistory, activeHelpStore, finishedFrom, finishedHelpStore, pointAlertId } from "../domain/activeHelp";
import type { AlertHistoryRepository } from "../domain/history";
import { startTracking, stopTracking } from "../useCases/tracking";

/** Contas que já tiveram o pedido em andamento procurado desde que o app abriu. */
const restored = new Set<string>();
export const forgetRestored = () => restored.clear();

/**
 * Mantém o cartão do pedido igual ao que acontece no servidor: volta depois de
 * reabrir o app, mostra quando o ponto confirma e fecha quando ele encerra.
 */
export function useHelpStatus(repo: Pick<AlertsRepository, "watchStatus"> = firestoreAlertsRepository, history: Pick<AlertHistoryRepository, "listSent"> = apiAlertHistoryRepository) {
  const { user, profile } = useAuth();
  const help = useSyncExternalStore(activeHelpStore.subscribe, activeHelpStore.get);
  const uid = profile?.role === "user" ? user?.uid : undefined;

  // Sessão encerrada por qualquer caminho: o atendimento que terminou some junto.
  const signedOut = !user;
  useEffect(() => {
    if (signedOut) finishedHelpStore.set(null);
  }, [signedOut]);

  useEffect(() => {
    if (!uid || restored.has(uid)) return;
    restored.add(uid);
    if (activeHelpStore.get()) return;
    history.listSent().then(
      (requests) => {
        const running = activeHelpFromHistory(requests, Date.now());
        if (!running || activeHelpStore.get()) return;
        activeHelpStore.set(running);
        void startTracking().catch(() => undefined);
      },
      // Sem rede agora: tenta de novo na próxima vez que o mapa abrir.
      () => void restored.delete(uid),
    );
  }, [uid, history]);

  const alertId = help ? pointAlertId(help) : null;
  useEffect(() => {
    if (!alertId) return;
    return repo.watchStatus(alertId, ({ status, arrived }) => {
      const current = activeHelpStore.get();
      if (!current || pointAlertId(current) !== alertId) return;
      if (status === "closed") {
        activeHelpStore.set(null);
        void stopTracking();
        const finished = finishedFrom({ ...current, acknowledged: true });
        finishedHelpStore.set(finished ? { ...finished, closedByPoint: true } : null);
        announce("O ponto encerrou o atendimento.");
      } else if ((status === "acknowledged" || arrived) && !current.acknowledged) {
        activeHelpStore.set({ ...current, acknowledged: true });
        announce("O ponto confirmou o seu pedido.");
      }
    });
  }, [alertId, repo]);
}

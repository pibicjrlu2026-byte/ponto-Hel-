import { useCallback, useEffect, useState } from "react";
import { apiAlertHistoryRepository } from "../data/alertHistoryRepository";
import { withRating, type AlertHistoryRepository, type SentRequest } from "../domain/history";

type State = { status: "loading" } | { status: "error" } | { status: "ready"; requests: SentRequest[] };

/** Pedidos de ajuda que ela enviou, com a avaliação do atendimento (issue #185). */
export function useSentAlerts(repo: AlertHistoryRepository = apiAlertHistoryRepository) {
  const [state, setState] = useState<State>({ status: "loading" });

  const load = useCallback(() => {
    setState({ status: "loading" });
    repo.listSent().then(
      (requests) => setState({ status: "ready", requests }),
      () => setState({ status: "error" }),
    );
  }, [repo]);
  useEffect(load, [load]);

  /** Grava e mostra a nota no lugar do formulário. Erro sobe para quem chamou. */
  const rate = useCallback(
    async (alertId: string, rating: number, comment: string) => {
      await repo.rate(alertId, rating, comment);
      const text = comment.trim() || null;
      setState((s) => (s.status === "ready" ? { status: "ready", requests: withRating(s.requests, alertId, { rating, comment: text }) } : s));
    },
    [repo],
  );

  return { state, reload: load, rate };
}

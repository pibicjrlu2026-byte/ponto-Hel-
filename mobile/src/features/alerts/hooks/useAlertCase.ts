import { useState } from "react";
import { openInMapsAppAfterWarning } from "@/shared/maps/externalMaps";
import type { AlertsRepository } from "../data/alertsRepository";
import { alertLocation } from "../domain/incomingAlert";
import type { IncomingAlert, OutcomeType } from "../domain/types";

type CaseDraft = { notes: string; outcomeType: OutcomeType | null; checklist: boolean[] };
/** O que a equipe já marcou em cada atendimento: trocar de aba no meio não apaga. Some ao encerrar ou fechar o app. */
const drafts = new Map<string, CaseDraft>();

/** Ações de quem recebeu um alerta: ver no mapa, assumir e encerrar o atendimento. */
export function useAlertCase(alert: IncomingAlert, repo: AlertsRepository) {
  const [draft, setDraft] = useState<CaseDraft>(() => drafts.get(alert.id) ?? { notes: alert.outcome ?? "", outcomeType: alert.outcomeType, checklist: [] });
  const { notes, outcomeType, checklist } = draft;
  const update = (patch: Partial<CaseDraft>) =>
    setDraft((d) => {
      const next = { ...d, ...patch };
      drafts.set(alert.id, next);
      return next;
    });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const location = alertLocation(alert);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch {
      setError("Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  async function showOnMap() {
    if (location && (await openInMapsAppAfterWarning(location)) === "failed") setError("Nenhum app de mapas abriu neste celular.");
  }

  return {
    location,
    notes,
    setNotes: (value: string) => update({ notes: value }),
    outcomeType,
    setOutcomeType: (value: OutcomeType) => update({ outcomeType: value }),
    checklist,
    toggleCheck: (i: number) => {
      const next = [...checklist];
      next[i] = !next[i];
      update({ checklist: next });
    },
    busy,
    error,
    showOnMap,
    acknowledge: () => run(() => repo.acknowledge(alert.id)),
    markArrived: () => run(() => repo.markArrived(alert.id)),
    close: () => (outcomeType ? run(async () => {
            await repo.close(alert.id, outcomeType, notes);
            drafts.delete(alert.id);
          }) : Promise.resolve()),
  };
}

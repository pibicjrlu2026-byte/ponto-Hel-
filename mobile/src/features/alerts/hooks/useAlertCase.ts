import { useState } from "react";
import { openInMapsAppAfterWarning } from "@/shared/maps/externalMaps";
import type { AlertsRepository } from "../data/alertsRepository";
import { alertLocation } from "../domain/incomingAlert";
import type { IncomingAlert, OutcomeType } from "../domain/types";

/** Ações de quem recebeu um alerta: ver no mapa, assumir e encerrar o atendimento. */
export function useAlertCase(alert: IncomingAlert, repo: AlertsRepository) {
  const [notes, setNotes] = useState(alert.outcome ?? "");
  const [outcomeType, setOutcomeType] = useState<OutcomeType | null>(alert.outcomeType);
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
    setNotes,
    outcomeType,
    setOutcomeType,
    busy,
    error,
    showOnMap,
    acknowledge: () => run(() => repo.acknowledge(alert.id)),
    markArrived: () => run(() => repo.markArrived(alert.id)),
    close: () => (outcomeType ? run(() => repo.close(alert.id, outcomeType, notes)) : Promise.resolve()),
  };
}

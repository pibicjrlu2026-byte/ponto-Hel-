import { useEffect } from "react";
import { surveyStore } from "@/features/usability/data/surveyStore";
import { trackUsage } from "@/shared/usage/trackUsage";

/**
 * Uma abertura do mapa: conta no indicador anônimo (issue #116) e no contador
 * local que libera o convite do questionário de usabilidade (issue #117).
 */
export function useMapOpened(): void {
  useEffect(() => {
    trackUsage("mapa_aberto");
    void surveyStore.countUse();
  }, []);
}

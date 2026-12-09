import { useEffect } from "react";
import { trackUsage } from "@/shared/usage/trackUsage";

/** Uma abertura do mapa: conta no indicador anônimo (issue #116). */
export function useMapOpened(): void {
  useEffect(() => {
    trackUsage("mapa_aberto");
  }, []);
}

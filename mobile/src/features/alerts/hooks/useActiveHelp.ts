import { useSyncExternalStore } from "react";
import { useNow } from "@/shared/hooks/useNow";
import { activeHelpStore, isHelpActive, type ActiveHelp } from "../domain/activeHelp";

const CHECK_MS = 30_000;

/** Pedido de ajuda em andamento; null depois dos 30 min do trajeto ou ao fechar. */
export function useActiveHelp(): { help: ActiveHelp | null; dismiss: () => void } {
  const help = useSyncExternalStore(activeHelpStore.subscribe, activeHelpStore.get);
  const now = useNow(CHECK_MS, help !== null);
  return { help: isHelpActive(help, now) ? help : null, dismiss: () => activeHelpStore.set(null) };
}

import { useCallback, useEffect, useRef } from "react";
import { activeHelpStore, isHelpActive } from "@/features/alerts/domain/activeHelp";
import { systemDialogs } from "@/shared/system/systemDialog";
import { IDLE_LOCK_MS, keepUnlocked } from "../domain/idleLock";

/** Rota em andamento, alerta recém-enviado ou caixa de permissão aberta (issue #158). */
const defaultHeld = () => keepUnlocked.isHeld() || isHelpActive(activeHelpStore.get(), Date.now()) || systemDialogs.isOpen();

type Options = { idleMs?: number; isHeld?: () => boolean };

/**
 * Chama `onIdle` depois de um tempo sem toques enquanto `enabled` (issue #140).
 * Devolve a função que marca atividade; ligue-a a cada toque na tela.
 */
export function useIdleLock(enabled: boolean, onIdle: () => void, { idleMs = IDLE_LOCK_MS, isHeld = defaultHeld }: Options = {}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ enabled, onIdle, isHeld });
  useEffect(() => {
    latest.current = { enabled, onIdle, isHeld };
  });

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const arm = useCallback(() => {
    clear();
    if (!latest.current.enabled) return;
    timer.current = setTimeout(() => {
      if (latest.current.isHeld()) arm();
      else latest.current.onIdle();
    }, idleMs);
  }, [idleMs]);

  useEffect(() => {
    latest.current.enabled = enabled;
    arm();
    return clear;
  }, [enabled, arm]);

  return arm;
}

/** Enquanto `active`, o app não tranca por tempo sem uso (só ao sair dele). */
export function useKeepUnlocked(active: boolean) {
  useEffect(() => (active ? keepUnlocked.hold() : undefined), [active]);
}

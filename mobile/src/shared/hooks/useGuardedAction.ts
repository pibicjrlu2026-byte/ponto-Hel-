import { useEffect, useMemo, useRef, useState } from "react";
import { createGuardedRunner } from "./guardedRunner";

const TAP_COOLDOWN_MS = 400;

/**
 * Evita que toques repetidos disparem a mesma ação várias vezes (issue #64).
 * A trava é síncrona, antes de o React re-renderizar o botão como desabilitado.
 */
export function useGuardedAction<A extends unknown[], R>(fn: (...args: A) => Promise<R>, cooldownMs = TAP_COOLDOWN_MS) {
  const [isRunning, setIsRunning] = useState(false);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  }, [fn]);

  const trigger = useMemo(
    () => createGuardedRunner((...args: A) => fnRef.current(...args), cooldownMs, setIsRunning),
    [cooldownMs],
  );

  return { trigger, isRunning };
}

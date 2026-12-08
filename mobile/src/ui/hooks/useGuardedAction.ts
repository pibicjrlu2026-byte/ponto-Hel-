import { useEffect, useMemo, useRef, useState } from "react";
import { createGuardedRunner } from "@/domain/guard";

/**
 * Evita que toques repetidos disparem a mesma ação várias vezes (issue #64).
 * A trava é síncrona, antes de o React re-renderizar o botão como desabilitado.
 */
export function useGuardedAction<A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
  cooldownMs = 400,
) {
  const [isRunning, setIsRunning] = useState(false);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  }, [fn]);

  // Uma trava por componente, estável entre renderizações.
  const trigger = useMemo(
    () => createGuardedRunner((...args: A) => fnRef.current(...args), cooldownMs, setIsRunning),
    [cooldownMs],
  );

  return { trigger, isRunning };
}

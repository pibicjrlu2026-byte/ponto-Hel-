/**
 * Executa `fn` no máximo uma vez por vez: chamadas feitas enquanto ela roda,
 * ou durante o cooldown depois dela, são ignoradas e retornam undefined.
 */
export function createGuardedRunner<A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
  cooldownMs: number,
  onRunningChange: (running: boolean) => void = () => {},
) {
  let locked = false;
  return async (...args: A): Promise<R | undefined> => {
    if (locked) return undefined;
    locked = true;
    onRunningChange(true);
    try {
      return await fn(...args);
    } finally {
      setTimeout(() => {
        locked = false;
        onRunningChange(false);
      }, cooldownMs);
    }
  };
}

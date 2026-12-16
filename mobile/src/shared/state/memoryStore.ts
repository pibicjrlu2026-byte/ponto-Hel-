type Listener = () => void;

/** Valor em memória com aviso a quem observa (useSyncExternalStore). */
export function createMemoryStore<T>() {
  let current: T | null = null;
  const listeners = new Set<Listener>();
  const emit = () => listeners.forEach((l) => l());
  return {
    get: () => current,
    set(value: T | null) {
      current = value;
      emit();
    },
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

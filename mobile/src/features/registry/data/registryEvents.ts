type Listener = () => void;
const listeners = new Set<Listener>();

/** Avisa listas e relatórios abertos que a base mudou, para buscarem de novo. */
export const registryChanged = () => listeners.forEach((l) => l());
export function onRegistryChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

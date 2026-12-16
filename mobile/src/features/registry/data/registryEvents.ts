type Listener = () => void;
const listeners = new Set<Listener>();

/** Avisa listas e relatórios abertos que a base mudou, para buscarem de novo. */
export const registryChanged = () => listeners.forEach((l) => l());
export function onRegistryChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const removedListeners = new Set<(id: string) => void>();

/** O item não existe mais na base: sai das listas na hora, e elas buscam de novo. */
export function registryRemoved(id: string): void {
  removedListeners.forEach((l) => l(id));
  registryChanged();
}
export function onRegistryRemoved(listener: (id: string) => void): () => void {
  removedListeners.add(listener);
  return () => void removedListeners.delete(listener);
}

import * as SecureStore from "expo-secure-store";
import type { KeyValueBackend } from "@/shared/firebase/chunkedStorage";
import { parsePendingHelp, serializePendingHelp, type PendingHelp } from "../domain/pendingHelp";

/** Nome neutro: não diz o que é guardado. */
const KEY = "q.p";

type Listener = () => void;

/**
 * O pedido que ainda não saiu (issue #75): na memória, para a tela, e no
 * armazenamento seguro do aparelho, para sobreviver ao app fechado. Só cabe um.
 */
export function createPendingHelpStore(backend: KeyValueBackend = SecureStore) {
  let current: PendingHelp | null = null;
  let loaded: Promise<void> | null = null;
  // Gravou ou apagou nesta sessão: o que estava no aparelho não vale mais.
  let touched = false;
  const listeners = new Set<Listener>();
  const set = (p: PendingHelp | null) => {
    current = p;
    listeners.forEach((l) => l());
  };
  return {
    /** Síncrono: o que está na memória. */
    get: () => current,
    /** Lê do aparelho uma vez (app reaberto); depois vale a memória. */
    load(): Promise<PendingHelp | null> {
      loaded ??= backend
        .getItemAsync(KEY)
        .catch(() => null)
        .then((raw) => {
          if (!touched) set(parsePendingHelp(raw));
        });
      return loaded.then(() => current);
    },
    async save(p: PendingHelp): Promise<void> {
      touched = true;
      set(p);
      await backend.setItemAsync(KEY, serializePendingHelp(p)).catch(() => undefined);
    },
    /** Entregue ou cancelado: some da memória e do aparelho. key: só se ainda for esse pedido. */
    async clear(key?: string): Promise<void> {
      if (key && current && current.key !== key) return;
      touched = true;
      set(null);
      await backend.deleteItemAsync(KEY).catch(() => undefined);
    },
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export type PendingHelpStore = ReturnType<typeof createPendingHelpStore>;
export const pendingHelpStore = createPendingHelpStore();

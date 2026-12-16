import * as SecureStore from "expo-secure-store";
import { createChunkedStorage, type KeyValueBackend } from "@/shared/firebase/chunkedStorage";
import type { QueuedVisit } from "../domain/visit";

/** Itens feitos sem internet, guardados no aparelho até o envio (issues #113 e #75). */
export interface LocalQueue<T extends { id: string }> {
  list(): Promise<T[]>;
  /** Mesmo id: troca o item. */
  add(item: T): Promise<void>;
  remove(id: string): Promise<void>;
}
export type VisitQueue = LocalQueue<QueuedVisit>;

function parse<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? (value as T[]) : [];
  } catch {
    return [];
  }
}

/** Uma fila por conta: outra pessoa que entre no aparelho não envia visitas alheias. */
export function createLocalQueue<T extends { id: string }>(key: string, backend: KeyValueBackend = SecureStore): LocalQueue<T> {
  const storage = createChunkedStorage(backend);
  const save = (items: T[]) => (items.length ? storage.setItem(key, JSON.stringify(items)) : storage.removeItem(key));
  return {
    async list() {
      return parse<T>(await storage.getItem(key));
    },
    async add(item) {
      const items = parse<T>(await storage.getItem(key)).filter((v) => v.id !== item.id);
      await save([...items, item]);
    },
    async remove(id) {
      await save(parse<T>(await storage.getItem(key)).filter((v) => v.id !== id));
    },
  };
}

/** Fila do formulário antigo ("Nova visita"): só esvazia o que ficou no aparelho antes da atualização. */
export const createVisitQueue = (uid: string, backend?: KeyValueBackend): VisitQueue => createLocalQueue<QueuedVisit>(`fieldwork.queue.${uid}`, backend);

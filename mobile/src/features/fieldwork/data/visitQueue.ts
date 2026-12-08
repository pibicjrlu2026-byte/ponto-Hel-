import * as SecureStore from "expo-secure-store";
import { createChunkedStorage, type KeyValueBackend } from "@/shared/firebase/chunkedStorage";
import type { QueuedVisit } from "../domain/visit";

/** Visitas feitas sem internet, guardadas no aparelho até o envio (issues #113 e #75). */
export interface VisitQueue {
  list(): Promise<QueuedVisit[]>;
  add(visit: QueuedVisit): Promise<void>;
  remove(id: string): Promise<void>;
}

function parse(raw: string | null): QueuedVisit[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? (value as QueuedVisit[]) : [];
  } catch {
    return [];
  }
}

/** Uma fila por conta: outra pessoa que entre no aparelho não envia visitas alheias. */
export function createVisitQueue(uid: string, backend: KeyValueBackend = SecureStore): VisitQueue {
  const storage = createChunkedStorage(backend);
  const key = `fieldwork.queue.${uid}`;
  const save = (items: QueuedVisit[]) => (items.length ? storage.setItem(key, JSON.stringify(items)) : storage.removeItem(key));
  return {
    async list() {
      return parse(await storage.getItem(key));
    },
    async add(visit) {
      const items = parse(await storage.getItem(key)).filter((v) => v.id !== visit.id);
      await save([...items, visit]);
    },
    async remove(id) {
      await save(parse(await storage.getItem(key)).filter((v) => v.id !== id));
    },
  };
}

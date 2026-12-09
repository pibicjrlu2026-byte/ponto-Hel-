import * as SecureStore from "expo-secure-store";
import { createChunkedStorage, type KeyValueBackend } from "@/shared/firebase/chunkedStorage";
import { parsePointsCache, serializePoints, type CachedPoints } from "../domain/pointsCache";
import type { SafePoint } from "../domain/types";

/** Nomes neutros: não dizem o que é guardado. */
const POINTS_KEY = "cache.l";
const TIME_KEY = "cache.t";

export type PointsCacheStore = {
  load(): Promise<CachedPoints | null>;
  save(points: SafePoint[], now: number): Promise<void>;
};

/**
 * Lista de pontos no armazenamento seguro do aparelho (criptografado pelo
 * Android, issue #75). A lista só é regravada quando muda; a hora, sempre.
 */
export function createPointsCacheStore(backend: KeyValueBackend = SecureStore): PointsCacheStore {
  const storage = createChunkedStorage(backend);
  let memory: { cache: CachedPoints | null; serialized: string | null } | null = null;
  const load = async () => {
    if (!memory) {
      const [points, time] = await Promise.all([storage.getItem(POINTS_KEY).catch(() => null), backend.getItemAsync(TIME_KEY).catch(() => null)]);
      const cache = parsePointsCache(points, time);
      memory = { cache, serialized: cache ? serializePoints(cache.points) : null };
    }
    return memory;
  };
  return {
    load: async () => (await load()).cache,
    async save(points, now) {
      const previous = await load();
      const serialized = serializePoints(points);
      memory = { cache: { savedAt: now, points }, serialized };
      try {
        if (serialized !== previous.serialized) await storage.setItem(POINTS_KEY, serialized);
        await backend.setItemAsync(TIME_KEY, String(now));
      } catch {
        // Sem espaço ou armazenamento indisponível: o mapa segue com a lista da memória.
      }
    },
  };
}

export const securePointsCache = createPointsCacheStore();

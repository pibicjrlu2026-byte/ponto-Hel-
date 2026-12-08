import * as Location from "expo-location";
import { api } from "@/data/api";
import { LocationBatcher, type Fix } from "@/domain/locationBatch";
import { subscribeLocation } from "@/services/location";

/** Quanto tempo o trajeto é compartilhado depois de um pedido de ajuda. */
const TRACKING_MS = 30 * 60_000;

let unsubscribe: (() => void) | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;
let batcher = new LocationBatcher();

async function send(batch: Fix[] | null) {
  if (batch?.length) await api.locations(batch).catch(() => undefined);
}

/**
 * Depois de um alerta, compartilha o trajeto com quem foi avisado por 30 min,
 * com o app aberto. Usa o mesmo GPS do mapa (services/location); o lote só
 * guarda leituras a cada 25 m e o servidor descarta saltos impossíveis.
 */
export async function startTracking(): Promise<void> {
  if (unsubscribe) return;
  const perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted) return;
  batcher = new LocationBatcher();
  unsubscribe = subscribeLocation((p) => {
    void send(batcher.add({ lat: p.latitude, lng: p.longitude, accuracy: p.accuracy, recordedAt: p.timestamp }));
  });
  stopTimer = setTimeout(() => void stopTracking(), TRACKING_MS);
}

export async function stopTracking(): Promise<void> {
  unsubscribe?.();
  unsubscribe = null;
  if (stopTimer) clearTimeout(stopTimer);
  stopTimer = null;
  await send(batcher.flush());
}

export const isTracking = () => unsubscribe !== null;

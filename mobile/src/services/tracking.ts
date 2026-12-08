import * as Location from "expo-location";
import { api } from "@/data/api";
import { LocationBatcher, type Fix } from "@/domain/locationBatch";

/** Quanto tempo o trajeto é compartilhado depois de um pedido de ajuda. */
const TRACKING_MS = 30 * 60_000;

let subscription: Location.LocationSubscription | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;
let batcher = new LocationBatcher();

async function send(batch: Fix[] | null) {
  if (batch?.length) await api.locations(batch).catch(() => undefined);
}

/**
 * Depois de um alerta, compartilha o trajeto com quem foi avisado por 30 min,
 * com o app aberto. Leituras só a cada 25 m e enviadas em lotes, não a cada
 * segundo; o servidor descarta saltos impossíveis.
 */
export async function startTracking(): Promise<void> {
  if (subscription) return;
  const perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted) return;
  batcher = new LocationBatcher();
  subscription = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 25, timeInterval: 10_000 }, (pos) => {
    void send(batcher.add({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy ?? 100, recordedAt: pos.timestamp }));
  });
  stopTimer = setTimeout(() => void stopTracking(), TRACKING_MS);
}

export async function stopTracking(): Promise<void> {
  subscription?.remove();
  subscription = null;
  if (stopTimer) clearTimeout(stopTimer);
  stopTimer = null;
  await send(batcher.flush());
}

export const isTracking = () => subscription !== null;

import * as Location from "@/shared/location/device";
import { subscribeLocation } from "@/shared/location/locationWatcher";
import { sendLocations } from "../data/alertsApi";
import { trackingStore } from "../domain/activeHelp";
import { TRACKING_MINUTES } from "../domain/helpMessages";
import { LocationBatcher, type Fix } from "../domain/locationBatch";

const MS_PER_MINUTE = 60_000;

let unsubscribe: (() => void) | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;
let batcher = new LocationBatcher();

async function send(batch: Fix[] | null) {
  if (batch?.length) await sendLocations(batch).catch(() => undefined);
}

/**
 * Depois de um alerta, compartilha o trajeto com quem foi avisado por 30 min,
 * com o app aberto. Usa o mesmo GPS do mapa; o lote só guarda leituras a cada
 * 25 m e o servidor descarta saltos impossíveis.
 */
export async function startTracking(): Promise<void> {
  if (unsubscribe) return;
  const perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted) return;
  batcher = new LocationBatcher();
  unsubscribe = subscribeLocation((p) => {
    void send(batcher.add({ lat: p.latitude, lng: p.longitude, accuracy: p.accuracy, recordedAt: p.timestamp }));
  });
  trackingStore.set(true);
  stopTimer = setTimeout(() => void stopTracking(), TRACKING_MINUTES * MS_PER_MINUTE);
}

export async function stopTracking(): Promise<void> {
  unsubscribe?.();
  unsubscribe = null;
  trackingStore.set(null);
  if (stopTimer) clearTimeout(stopTimer);
  stopTimer = null;
  await send(batcher.flush());
}

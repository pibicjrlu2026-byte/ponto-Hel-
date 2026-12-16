import * as Location from "@/shared/location/device";
import { withTimeout } from "@/shared/async/withTimeout";
import { withSystemDialog } from "@/shared/system/systemDialog";
import type { Coordinates } from "@/shared/geo/geo";

/**
 * Pede a permissão (se preciso) e lê a posição atual uma vez; null se a pessoa negar.
 * Com timeoutMs, só a leitura do GPS (não o diálogo de permissão) tem tempo-limite.
 */
export async function requestCurrentPosition(timeoutMs?: number): Promise<Coordinates | null> {
  const perm = await withSystemDialog(() => Location.requestForegroundPermissionsAsync());
  if (!perm.granted) return null;
  const reading = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  const { coords } = await (timeoutMs ? withTimeout(reading, timeoutMs) : reading);
  return { latitude: coords.latitude, longitude: coords.longitude };
}

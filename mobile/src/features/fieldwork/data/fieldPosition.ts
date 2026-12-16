import * as Location from "@/shared/location/device";
import { withSystemDialog } from "@/shared/system/systemDialog";
import type { Position } from "../domain/visit";

/** Posição pelo GPS com a precisão em metros; null se a pessoa negar a permissão. Funciona sem internet. */
export async function readFieldPosition(): Promise<Position | null> {
  const perm = await withSystemDialog(() => Location.requestForegroundPermissionsAsync());
  if (!perm.granted) return null;
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy ?? null };
}

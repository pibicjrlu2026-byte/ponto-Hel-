import * as Location from "expo-location";
import { withSystemDialog } from "@/shared/system/systemDialog";
import type { Coordinates } from "@/shared/geo/geo";

/** Pede a permissão (se preciso) e lê a posição atual uma vez; null se a pessoa negar. */
export async function requestCurrentPosition(): Promise<Coordinates | null> {
  const perm = await withSystemDialog(() => Location.requestForegroundPermissionsAsync());
  if (!perm.granted) return null;
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return { latitude: coords.latitude, longitude: coords.longitude };
}

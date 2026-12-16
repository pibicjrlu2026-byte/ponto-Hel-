import * as Location from "@/shared/location/device";
import type { Coordinates } from "@/shared/geo/geo";
import { restartLocation, subscribeLocation } from "@/shared/location/locationWatcher";
import { withSystemDialog } from "@/shared/system/systemDialog";
import type { LocationPermission, LocationProvider } from "../domain/location";

const toCoords = ({ latitude, longitude }: Coordinates): Coordinates => ({ latitude, longitude });

const toPermission = (p: Location.LocationPermissionResponse): LocationPermission => ({
  granted: p.granted,
  canAskAgain: p.canAskAgain,
  undetermined: p.status === Location.PermissionStatus.UNDETERMINED,
});

/** GPS do aparelho, pelo acompanhamento único do app (shared/location, issue #44). */
export const expoLocationProvider: LocationProvider = {
  permission: async () => toPermission(await Location.getForegroundPermissionsAsync()),
  requestPermission: async () => toPermission(await withSystemDialog(() => Location.requestForegroundPermissionsAsync())),
  lastKnown: async () => {
    const p = await Location.getLastKnownPositionAsync();
    return p ? toCoords(p.coords) : null;
  },
  current: async () => toCoords((await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })).coords),
  watch: (listener) => subscribeLocation((p) => listener(toCoords(p))),
  restart: restartLocation,
};

/** GPS do aparelho. No navegador, o Metro usa device.web.ts no lugar. */
export {
  Accuracy,
  getCurrentPositionAsync,
  getForegroundPermissionsAsync,
  getLastKnownPositionAsync,
  PermissionStatus,
  requestForegroundPermissionsAsync,
  watchPositionAsync,
} from "expo-location";
export type { LocationObject, LocationOptions, LocationPermissionResponse, LocationSubscription } from "expo-location";

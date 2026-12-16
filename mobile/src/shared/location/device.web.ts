import type { LocationObject, LocationOptions, LocationPermissionResponse, LocationSubscription } from "expo-location";

/**
 * Localização no navegador, direto em navigator.geolocation. A versão web do
 * expo-location espera para sempre quando o navegador não responde (sem timeout),
 * ignora erros do acompanhamento e falha onde não existe navigator.permissions.
 */
export type { LocationObject, LocationOptions, LocationPermissionResponse, LocationSubscription };

export const Accuracy = { Lowest: 1, Low: 2, Balanced: 3, High: 4, Highest: 5, BestForNavigation: 6 } as const;
export const PermissionStatus = { GRANTED: "granted", UNDETERMINED: "undetermined", DENIED: "denied" } as const;

const PRECISE_TIMEOUT_MS = 10_000;
const COARSE_TIMEOUT_MS = 15_000;
/** Posição de até 1 minuto atrás ainda serve para achar o ponto mais próximo. */
const MAX_AGE_MS = 60_000;
const PERMISSION_DENIED = 1;

type GeoError = { code: number; message: string };
type GeoPosition = { coords: LocationObject["coords"]; timestamp: number };
type GeoOptions = { enableHighAccuracy: boolean; timeout: number; maximumAge: number };
type Geolocation = {
  getCurrentPosition(ok: (p: GeoPosition) => void, fail: (e: GeoError) => void, options: GeoOptions): void;
  watchPosition(ok: (p: GeoPosition) => void, fail: (e: GeoError) => void, options: GeoOptions): number;
  clearWatch(id: number): void;
};
type Nav = { geolocation?: Geolocation; permissions?: { query(d: { name: string }): Promise<{ state: "granted" | "denied" | "prompt" }> } };

const nav = (): Nav => (typeof navigator === "undefined" ? {} : (navigator as unknown as Nav));
let last: LocationObject | null = null;
/** Resposta desta visita, para navegadores que não informam a permissão. */
let answered: "granted" | "denied" | null = null;

const keep = ({ coords: c, timestamp }: GeoPosition): LocationObject => {
  last = {
    coords: { latitude: c.latitude, longitude: c.longitude, altitude: c.altitude, accuracy: c.accuracy, altitudeAccuracy: c.altitudeAccuracy, heading: c.heading, speed: c.speed } as LocationObject["coords"],
    timestamp,
  };
  answered = "granted";
  return last;
};

const read = (geo: Geolocation, options: GeoOptions) => new Promise<LocationObject>((resolve, reject) => geo.getCurrentPosition((p) => resolve(keep(p)), reject, options));

const response = (status: "granted" | "denied" | "undetermined"): LocationPermissionResponse =>
  // Depois de negar, só o próprio navegador (cadeado do endereço) libera de novo.
  ({ status, granted: status === "granted", canAskAgain: status !== "denied", expires: "never" }) as LocationPermissionResponse;

export async function getForegroundPermissionsAsync(): Promise<LocationPermissionResponse> {
  if (!nav().geolocation) throw new Error("Localização indisponível neste navegador");
  const state = await nav().permissions?.query({ name: "geolocation" }).then((p) => p.state).catch(() => null);
  if (state === "granted" || state === "denied") return response(state);
  return response(answered ?? "undetermined");
}

export async function requestForegroundPermissionsAsync(): Promise<LocationPermissionResponse> {
  const current = await getForegroundPermissionsAsync();
  if (current.granted) return current;
  try {
    await read(nav().geolocation!, { enableHighAccuracy: false, timeout: COARSE_TIMEOUT_MS, maximumAge: MAX_AGE_MS });
    return response("granted");
  } catch (e) {
    // Sem sinal ou tempo esgotado não é recusa: a leitura seguinte tenta de novo.
    answered = (e as GeoError).code === PERMISSION_DENIED ? "denied" : "granted";
    return response(answered);
  }
}

export async function getLastKnownPositionAsync(): Promise<LocationObject | null> {
  return last && Date.now() - last.timestamp <= MAX_AGE_MS ? last : null;
}

/** Tenta a posição precisa e, sem sinal de GPS (computador, prédio), aceita a aproximada. */
export async function getCurrentPositionAsync(options: LocationOptions = {}): Promise<LocationObject> {
  const geo = nav().geolocation;
  if (!geo) throw new Error("Localização indisponível neste navegador");
  const coarse = { enableHighAccuracy: false, timeout: COARSE_TIMEOUT_MS, maximumAge: MAX_AGE_MS };
  if ((options.accuracy ?? 0) <= Accuracy.Balanced) return read(geo, coarse);
  return read(geo, { enableHighAccuracy: true, timeout: PRECISE_TIMEOUT_MS, maximumAge: 0 }).catch((e: GeoError) => {
    if (e.code === PERMISSION_DENIED) throw e;
    return read(geo, coarse);
  });
}

export async function watchPositionAsync(_options: LocationOptions, listener: (p: LocationObject) => void): Promise<LocationSubscription> {
  const geo = nav().geolocation;
  if (!geo) throw new Error("Localização indisponível neste navegador");
  // Falha passageira (túnel, aba em segundo plano): o navegador segue tentando.
  const id = geo.watchPosition((p) => listener(keep(p)), () => undefined, { enableHighAccuracy: true, timeout: COARSE_TIMEOUT_MS, maximumAge: 5_000 });
  return { remove: () => geo.clearWatch(id) };
}

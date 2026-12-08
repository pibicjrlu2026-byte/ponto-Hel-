export type Coords = { lat: number; lng: number };

const EARTH_RADIUS_M = 6_371_000;
const MAX_LAT = 90;
const MAX_LNG = 180;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Distância em metros pela fórmula de haversine. */
export function distanceMeters(a: Coords, b: Coords): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

export function isValidCoords(lat: unknown, lng: unknown): boolean {
  return isFiniteNumber(lat) && isFiniteNumber(lng) && Math.abs(lat) <= MAX_LAT && Math.abs(lng) <= MAX_LNG;
}

/** Lê `{ lat, lng }` de um valor vindo de JSON; null se faltar ou for inválido. */
export function parseCoords(raw: unknown): Coords | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { lat, lng } = raw as { lat?: unknown; lng?: unknown };
  return isValidCoords(lat, lng) ? { lat: lat as number, lng: lng as number } : null;
}

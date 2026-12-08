export type Coordinates = { latitude: number; longitude: number };

const EARTH_RADIUS_M = 6_371_000;
const METERS_PER_KM = 1000;
const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;
const toRad = (deg: number) => (deg * Math.PI) / 180;

export function isValidCoordinates(c: Coordinates | null | undefined): c is Coordinates {
  return (
    !!c &&
    Number.isFinite(c.latitude) &&
    Number.isFinite(c.longitude) &&
    Math.abs(c.latitude) <= MAX_LATITUDE &&
    Math.abs(c.longitude) <= MAX_LONGITUDE
  );
}

/** Distância em metros entre dois pontos (fórmula de haversine). */
export function distanceInMeters(a: Coordinates, b: Coordinates): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function findNearest<T extends Coordinates>(origin: Coordinates, items: readonly T[]): { item: T; distance: number } | null {
  let best: { item: T; distance: number } | null = null;
  for (const item of items) {
    const distance = distanceInMeters(origin, item);
    if (!best || distance < best.distance) best = { item, distance };
  }
  return best;
}

export function formatDistance(meters: number): string {
  if (meters < METERS_PER_KM) return `${Math.round(meters)} m`;
  return `${(meters / METERS_PER_KM).toFixed(1).replace(".", ",")} km`;
}

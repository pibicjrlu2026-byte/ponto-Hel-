import { isValidCoords, type Coords } from "../geo.js";

/** Lê lat/lng da query; null se ausentes ou inválidas. */
export function parseCoordsQuery(params: URLSearchParams): Coords | null {
  if (!params.has("lat") || !params.has("lng")) return null;
  const lat = Number(params.get("lat"));
  const lng = Number(params.get("lng"));
  return isValidCoords(lat, lng) ? { lat, lng } : null;
}

export function clampInt(value: string | null, min: number, max: number, fallback: number): number {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

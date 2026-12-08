import { distanceMeters, type Coords } from "./geo.js";

/** Só campos públicos do ponto: nada de telefone, CNPJ ou status interno. */
export type PublicPoint = {
  id: string;
  name: string;
  activity: string | null;
  address: string | null;
  hours: string | null;
  phone: string | null;
  lat: number;
  lng: number;
  distanceM?: number;
};

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);

export function toPublicPoint(id: string, f: Record<string, unknown>): PublicPoint | null {
  if (f.status !== "liberado" || typeof f.lat !== "number" || typeof f.lng !== "number" || typeof f.name !== "string") return null;
  return { id, name: f.name, activity: str(f.activity), address: str(f.address), hours: str(f.hours), phone: str(f.phone), lat: f.lat, lng: f.lng };
}

/** Ordena pela distância e aplica raio e limite (issue #70). */
export function nearest(points: PublicPoint[], from: Coords | null, radiusKm: number | null, limit: number): PublicPoint[] {
  if (!from) return points.slice(0, limit);
  return points
    .map((p) => ({ ...p, distanceM: Math.round(distanceMeters(from, p)) }))
    .filter((p) => radiusKm === null || p.distanceM <= radiusKm * 1000)
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, limit);
}

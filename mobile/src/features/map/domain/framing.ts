import type { Coordinates } from "@/shared/geo/geo";

export type Bounds = { ne: Coordinates; sw: Coordinates };

/** Retângulo que contém a pessoa e o ponto, para enquadrar os dois no mapa. */
export function boundsFor(a: Coordinates, b: Coordinates): Bounds {
  return {
    ne: { latitude: Math.max(a.latitude, b.latitude), longitude: Math.max(a.longitude, b.longitude) },
    sw: { latitude: Math.min(a.latitude, b.latitude), longitude: Math.min(a.longitude, b.longitude) },
  };
}

/**
 * Decide quando reenquadrar: uma vez por ponto mais próximo (ou só a pessoa
 * se ainda não há ponto), sem brigar com o arraste do mapa depois.
 */
export function nextFrameKey(current: string | null, nearestId: string | null): string | null {
  const key = nearestId ? `ponto:${nearestId}` : "pessoa";
  if (current === key || (current && !nearestId)) return null;
  return key;
}

import { distanceInMeters, type Coordinates } from "@/shared/geo/geo";

export type Bounds = { ne: Coordinates; sw: Coordinates };

/** Retângulo que contém a pessoa e o ponto, para enquadrar os dois no mapa. */
export function boundsFor(a: Coordinates, b: Coordinates): Bounds {
  return {
    ne: { latitude: Math.max(a.latitude, b.latitude), longitude: Math.max(a.longitude, b.longitude) },
    sw: { latitude: Math.min(a.latitude, b.latitude), longitude: Math.min(a.longitude, b.longitude) },
  };
}

/** Retângulo que contém todos os pontos (pelo menos um). */
export function boundsOf(all: readonly Coordinates[]): Bounds {
  const lats = all.map((c) => c.latitude);
  const lngs = all.map((c) => c.longitude);
  return {
    ne: { latitude: Math.max(...lats), longitude: Math.max(...lngs) },
    sw: { latitude: Math.min(...lats), longitude: Math.min(...lngs) },
  };
}

/** Pontos a mais no primeiro enquadramento: os mais perto, até este raio. */
export const FRAME = { extraPoints: 4, minRadiusM: 3000, maxRadiusM: 8000 };

type Placed = Coordinates & { id: string };

/**
 * O que enquadrar ao abrir o mapa: a pessoa, o ponto em destaque e os outros
 * pontos mais próximos (até 4, num raio de 3 a 8 km). Antes só o mais próximo
 * aparecia e parecia que o mapa tinha um ponto só.
 */
export function framingTargets(me: Coordinates, focus: Placed, points: readonly Placed[]): Coordinates[] {
  const radius = Math.min(FRAME.maxRadiusM, Math.max(FRAME.minRadiusM, 1.5 * distanceInMeters(me, focus)));
  const others = points
    .filter((p) => p.id !== focus.id)
    .map((p) => ({ p, d: distanceInMeters(me, p) }))
    .filter(({ d }) => d <= radius)
    .sort((a, b) => a.d - b.d)
    .slice(0, FRAME.extraPoints)
    .map(({ p }) => p);
  return [me, focus, ...others];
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

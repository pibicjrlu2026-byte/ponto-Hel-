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

/** Acima disto o mapa está tão afastado que a pessoa vira só um ponto perdido na cidade (~33 km de altura). */
const FAR_SPAN = 0.3;

type Screen = { width: number; height: number };
type Covered = { top: number; bottom: number };

/**
 * A pessoa saiu da parte visível do mapa (fora da tela ou atrás do painel), ou o
 * mapa está afastado demais? É quando aparece o botão de voltar para ela.
 */
export function isAway(me: Coordinates, view: Bounds, screen: Screen, covered: Covered): boolean {
  const height = view.ne.latitude - view.sw.latitude;
  const width = view.ne.longitude - view.sw.longitude;
  if (height <= 0 || width <= 0) return false;
  if (height > FAR_SPAN) return true;
  const x = (me.longitude - view.sw.longitude) / width;
  const y = ((view.ne.latitude - me.latitude) / height) * screen.height;
  return x < 0 || x > 1 || y < covered.top || y > screen.height - covered.bottom;
}

/** Cerca de 600 m para cada lado: o quarteirão da pessoa e as ruas em volta. */
const AROUND = 0.0055;
export const aroundMe = (me: Coordinates): Bounds => ({
  ne: { latitude: me.latitude + AROUND, longitude: me.longitude + AROUND },
  sw: { latitude: me.latitude - AROUND, longitude: me.longitude - AROUND },
});

import { distanceInMeters, type Coordinates } from "@/shared/geo/geo";

/** Rota a pé recebida da API (ou calculada em linha reta, sem internet). */
export type RouteStep = { instruction: string; distanceM: number; at: Coordinates };
export type WalkingRoute = { distanceM: number; durationS: number; path: Coordinates[]; steps: RouteStep[]; approximate: boolean };

export type RouteProgress = {
  /** Distância da pessoa até a linha da rota. */
  offRouteM: number;
  /** Quanto falta andar pela rota até o ponto. */
  remainingM: number;
  next: RouteStep | null;
  toNextM: number;
  arrived: boolean;
};

export const ARRIVAL_M = 30;
export const OFF_ROUTE_M = 40;
export const REROUTE_EVERY_MS = 20_000;
/** Velocidade média de caminhada, em m/s. */
const WALK_SPEED_MPS = 1.3;
/** Folga para não anunciar como "próxima" uma instrução que a pessoa acabou de passar. */
const PASSED_STEP_TOLERANCE_M = 5;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;

export function straightRoute(from: Coordinates, to: Coordinates): WalkingRoute {
  const d = Math.round(distanceInMeters(from, to));
  return {
    distanceM: d,
    durationS: Math.round(d / WALK_SPEED_MPS),
    path: [from, to],
    steps: [{ instruction: "Siga em direção ao ponto de acolhimento", distanceM: d, at: from }],
    approximate: true,
  };
}

/** Projeção de p no segmento a–b (plano local, suficiente para poucos km). */
function project(p: Coordinates, a: Coordinates, b: Coordinates): Coordinates {
  const k = Math.cos((p.latitude * Math.PI) / 180);
  const [ax, ay, bx, by, px, py] = [a.longitude * k, a.latitude, b.longitude * k, b.latitude, p.longitude * k, p.latitude];
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return { latitude: ay + t * dy, longitude: (ax + t * dx) / k };
}

/** Segmento da rota mais perto da pessoa e o ponto dela projetado nele. */
function closestSegment(path: Coordinates[], me: Coordinates) {
  let best = { segment: 0, distance: Infinity, point: path[0]! };
  for (let i = 0; i < path.length - 1; i++) {
    const point = project(me, path[i]!, path[i + 1]!);
    const distance = distanceInMeters(me, point);
    if (distance < best.distance) best = { segment: i, distance, point };
  }
  return best;
}

/** Distância acumulada do início da rota até cada vértice. */
function cumulativeDistances(path: Coordinates[]): number[] {
  const along = [0];
  for (let i = 1; i < path.length; i++) along.push(along[i - 1]! + distanceInMeters(path[i - 1]!, path[i]!));
  return along;
}

/** Cada instrução fica no vértice mais próximo de onde ela acontece. */
function nearestVertex(path: Coordinates[], c: Coordinates): number {
  let index = 0;
  let min = Infinity;
  path.forEach((v, i) => {
    const d = distanceInMeters(v, c);
    if (d < min) {
      min = d;
      index = i;
    }
  });
  return index;
}

/** Onde a pessoa está na rota: distância fora dela, quanto falta e a próxima instrução. */
export function routeProgress(route: WalkingRoute, me: Coordinates): RouteProgress {
  const { path } = route;
  const closest = closestSegment(path, me);
  const along = cumulativeDistances(path);
  const position = along[closest.segment]! + distanceInMeters(path[closest.segment]!, closest.point);
  const total = along[along.length - 1]!;

  let next: RouteStep | null = null;
  let toNextM = 0;
  for (const step of route.steps) {
    const at = along[nearestVertex(path, step.at)]!;
    if (at > position + PASSED_STEP_TOLERANCE_M) {
      next = step;
      toNextM = at - position;
      break;
    }
  }
  const arrived = distanceInMeters(me, path[path.length - 1]!) <= ARRIVAL_M;
  return { offRouteM: closest.distance, remainingM: Math.max(0, total - position), next, toNextM, arrived };
}

export const isOffRoute = (p: RouteProgress) => p.offRouteM > OFF_ROUTE_M;

/** Recalcula a rota quando a pessoa sai dela, sem pedir de novo a cada leitura. */
export function shouldReroute(p: RouteProgress, lastRerouteAt: number, now: number): boolean {
  return !p.arrived && isOffRoute(p) && now - lastRerouteAt >= REROUTE_EVERY_MS;
}

export function formatDuration(seconds: number): string {
  const min = Math.max(1, Math.round(seconds / SECONDS_PER_MINUTE));
  if (min < MINUTES_PER_HOUR) return `${min} min`;
  const h = Math.floor(min / MINUTES_PER_HOUR);
  const m = min % MINUTES_PER_HOUR;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Tempo restante proporcional ao que falta andar. */
export function remainingSeconds(route: WalkingRoute, remainingM: number): number {
  if (route.distanceM <= 0) return 0;
  return (route.durationS * remainingM) / route.distanceM;
}

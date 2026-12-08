import { distanceInMeters, type Coordinates } from "./geo";

/** Rota a pé recebida da API (ou calculada em linha reta, sem internet). */
export type RouteStep = { instruction: string; distanceM: number; at: Coordinates };
export type WalkingRoute = { distanceM: number; durationS: number; path: Coordinates[]; steps: RouteStep[]; approximate: boolean };

export type RouteProgress = {
  /** Distância da pessoa até a linha da rota. */
  offRouteM: number;
  /** Quanto falta andar pela rota até o ponto. */
  remainingM: number;
  /** Próxima instrução e a distância até ela. */
  next: RouteStep | null;
  toNextM: number;
  arrived: boolean;
};

export const ARRIVAL_M = 30;
export const OFF_ROUTE_M = 40;
export const REROUTE_EVERY_MS = 20_000;
const WALK_MS = 1.3;

export function straightRoute(from: Coordinates, to: Coordinates): WalkingRoute {
  const d = Math.round(distanceInMeters(from, to));
  return {
    distanceM: d,
    durationS: Math.round(d / WALK_MS),
    path: [from, to],
    steps: [{ instruction: "Siga em direção ao ponto de acolhimento", distanceM: d, at: from }],
    approximate: true,
  };
}

/** Projeção de p no segmento a–b (plano local, suficiente para poucos km). */
function project(p: Coordinates, a: Coordinates, b: Coordinates): { point: Coordinates; t: number } {
  const k = Math.cos((p.latitude * Math.PI) / 180);
  const ax = a.longitude * k, ay = a.latitude, bx = b.longitude * k, by = b.latitude, px = p.longitude * k, py = p.latitude;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return { point: { latitude: ay + t * dy, longitude: (ax + t * dx) / k }, t };
}

/** Onde a pessoa está na rota: distância fora dela, quanto falta e a próxima instrução. */
export function routeProgress(route: WalkingRoute, me: Coordinates): RouteProgress {
  const path = route.path;
  const destination = path[path.length - 1]!;
  let best = { seg: 0, dist: Infinity, point: path[0]! };
  for (let i = 0; i < path.length - 1; i++) {
    const { point } = project(me, path[i]!, path[i + 1]!);
    const dist = distanceInMeters(me, point);
    if (dist < best.dist) best = { seg: i, dist, point };
  }
  // Distância acumulada do início da rota até cada vértice.
  const along: number[] = [0];
  for (let i = 1; i < path.length; i++) along.push(along[i - 1]! + distanceInMeters(path[i - 1]!, path[i]!));
  const position = along[best.seg]! + distanceInMeters(path[best.seg]!, best.point);
  const total = along[along.length - 1]!;

  // Cada instrução fica no vértice mais próximo de onde ela acontece.
  const vertexOf = (c: Coordinates) => {
    let idx = 0, min = Infinity;
    path.forEach((v, i) => {
      const d = distanceInMeters(v, c);
      if (d < min) { min = d; idx = i; }
    });
    return idx;
  };
  let next: RouteStep | null = null;
  let toNextM = 0;
  for (const step of route.steps) {
    const at = along[vertexOf(step.at)]!;
    if (at > position + 5) {
      next = step;
      toNextM = at - position;
      break;
    }
  }
  const arrived = distanceInMeters(me, destination) <= ARRIVAL_M;
  return { offRouteM: best.dist, remainingM: Math.max(0, total - position), next, toNextM, arrived };
}

/** Recalcula a rota quando a pessoa sai dela, sem pedir de novo a cada leitura. */
export function shouldReroute(p: RouteProgress, lastRerouteAt: number, now: number): boolean {
  return !p.arrived && p.offRouteM > OFF_ROUTE_M && now - lastRerouteAt >= REROUTE_EVERY_MS;
}

export function formatDuration(seconds: number): string {
  const min = Math.max(1, Math.round(seconds / 60));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Tempo restante proporcional ao que falta andar. */
export function remainingSeconds(route: WalkingRoute, remainingM: number): number {
  if (route.distanceM <= 0) return 0;
  return (route.durationS * remainingM) / route.distanceM;
}

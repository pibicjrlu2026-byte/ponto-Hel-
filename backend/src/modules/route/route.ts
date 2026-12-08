import { distanceMeters, parseCoords, type Coords } from "../../shared/geo.js";

/** Rota a pé: caminho como [lat, lng], passos em português. */
export type RouteStep = { instruction: string; distanceM: number; lat: number; lng: number };
export type Route = { distanceM: number; durationS: number; path: [number, number][]; steps: RouteStep[]; approximate: boolean };
export type RouteRequest = { from: Coords; to: Coords };

export const MAX_ROUTE_KM = 50;
/** Velocidade média a pé (1,3 m/s ≈ 4,7 km/h). */
export const WALKING_SPEED_MPS = 1.3;
/** 4 casas decimais ≈ 11 m: o provedor externo não recebe a posição exata. */
const COORD_PRECISION = 1e4;

const round = (value: number) => Math.round(value * COORD_PRECISION) / COORD_PRECISION;
export const roundCoord = (c: Coords): Coords => ({ lat: round(c.lat), lng: round(c.lng) });

export const isTooFarToWalk = (from: Coords, to: Coords) => distanceMeters(from, to) > MAX_ROUTE_KM * 1000;

export function parseRouteRequest(body: unknown): RouteRequest | null {
  if (!body || typeof body !== "object") return null;
  const raw = body as { from?: unknown; to?: unknown };
  const from = parseCoords(raw.from);
  const to = parseCoords(raw.to);
  return from && to ? { from, to } : null;
}

/** Rota de reserva quando o serviço de rotas não responde. */
export function straightLine(from: Coords, to: Coords): Route {
  const distanceM = Math.round(distanceMeters(from, to));
  return {
    distanceM,
    durationS: Math.round(distanceM / WALKING_SPEED_MPS),
    path: [[from.lat, from.lng], [to.lat, to.lng]],
    steps: [{ instruction: "Siga em direção ao ponto de acolhimento", distanceM, lat: from.lat, lng: from.lng }],
    approximate: true,
  };
}

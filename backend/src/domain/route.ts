import { distanceMeters, isValidCoords, type Coords } from "./geo.js";

/** Rota a pé: caminho como [lat, lng], passos em português. */
export type RouteStep = { instruction: string; distanceM: number; lat: number; lng: number };
export type Route = { distanceM: number; durationS: number; path: [number, number][]; steps: RouteStep[]; approximate: boolean };

export const MAX_ROUTE_KM = 50;
/** Velocidade média a pé usada na linha reta (1,3 m/s ≈ 4,7 km/h). */
const WALK_MS = 1.3;

/** Arredonda para 4 casas (~11 m): o provedor externo não recebe a posição exata. */
export const roundCoord = (c: Coords): Coords => ({ lat: Math.round(c.lat * 1e4) / 1e4, lng: Math.round(c.lng * 1e4) / 1e4 });

export function parseRouteRequest(body: unknown): { from: Coords; to: Coords } | null {
  if (!body || typeof body !== "object") return null;
  const b = body as { from?: { lat?: unknown; lng?: unknown }; to?: { lat?: unknown; lng?: unknown } };
  if (!b.from || !b.to || !isValidCoords(b.from.lat, b.from.lng) || !isValidCoords(b.to.lat, b.to.lng)) return null;
  return { from: { lat: b.from.lat as number, lng: b.from.lng as number }, to: { lat: b.to.lat as number, lng: b.to.lng as number } };
}

/** Rota de reserva quando o serviço de rotas não responde. */
export function straightLine(from: Coords, to: Coords): Route {
  const d = Math.round(distanceMeters(from, to));
  return {
    distanceM: d,
    durationS: Math.round(d / WALK_MS),
    path: [[from.lat, from.lng], [to.lat, to.lng]],
    steps: [{ instruction: "Siga em direção ao ponto de acolhimento", distanceM: d, lat: from.lat, lng: from.lng }],
    approximate: true,
  };
}

const TURN: Record<string, string> = {
  left: "Vire à esquerda",
  right: "Vire à direita",
  "slight left": "Mantenha-se à esquerda",
  "slight right": "Mantenha-se à direita",
  "sharp left": "Vire bem à esquerda",
  "sharp right": "Vire bem à direita",
  uturn: "Faça o retorno",
  straight: "Siga em frente",
};

type OsrmManeuver = { type?: string; modifier?: string; location?: [number, number] };
type OsrmStep = { maneuver?: OsrmManeuver; name?: string; distance?: number };

/** Instrução curta em português a partir da manobra do OSRM. */
export function instructionFor(m: OsrmManeuver, name: string): string {
  const street = name ? ` na ${name}` : "";
  const onto = name ? ` para a ${name}` : "";
  switch (m.type) {
    case "depart": return `Comece a caminhar${street}`;
    case "arrive": return "Você chegou ao ponto de acolhimento";
    case "roundabout":
    case "rotary": return `Entre na rotatória${onto}`;
    case "continue":
    case "new name": return `Continue${street}`;
    default: {
      const turn = TURN[m.modifier ?? "straight"] ?? "Siga em frente";
      return `${turn}${onto}`;
    }
  }
}

/** Converte a resposta do OSRM (geometries=geojson, steps=true). null se não houver rota. */
export function parseOsrm(body: unknown): Route | null {
  const r = (body as { code?: string; routes?: { distance: number; duration: number; geometry?: { coordinates?: [number, number][] }; legs?: { steps?: OsrmStep[] }[] }[] } | null);
  if (!r || r.code !== "Ok" || !r.routes?.length) return null;
  const route = r.routes[0]!;
  const coords = route.geometry?.coordinates ?? [];
  if (coords.length < 2) return null;
  const steps: RouteStep[] = (route.legs ?? []).flatMap((leg) =>
    (leg.steps ?? []).map((s) => ({
      instruction: instructionFor(s.maneuver ?? {}, s.name ?? ""),
      distanceM: Math.round(s.distance ?? 0),
      lng: s.maneuver?.location?.[0] ?? 0,
      lat: s.maneuver?.location?.[1] ?? 0,
    })),
  );
  return {
    distanceM: Math.round(route.distance),
    // O perfil a pé do OSRM costuma ser otimista; usa o maior entre ele e 1,3 m/s.
    durationS: Math.round(Math.max(route.duration, route.distance / WALK_MS)),
    path: coords.map(([lng, lat]) => [lat, lng] as [number, number]),
    steps,
    approximate: false,
  };
}

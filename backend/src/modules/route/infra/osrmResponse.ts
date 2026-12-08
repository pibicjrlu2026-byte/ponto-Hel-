import { WALKING_SPEED_MPS, type Route, type RouteStep } from "../route.js";

type OsrmManeuver = { type?: string; modifier?: string; location?: [number, number] };
type OsrmStep = { maneuver?: OsrmManeuver; name?: string; distance?: number };
type OsrmRoute = { distance: number; duration: number; geometry?: { coordinates?: [number, number][] }; legs?: { steps?: OsrmStep[] }[] };
type OsrmBody = { code?: string; routes?: OsrmRoute[] };

const GO_STRAIGHT = "Siga em frente";

const TURN: Record<string, string> = {
  left: "Vire à esquerda",
  right: "Vire à direita",
  "slight left": "Mantenha-se à esquerda",
  "slight right": "Mantenha-se à direita",
  "sharp left": "Vire bem à esquerda",
  "sharp right": "Vire bem à direita",
  uturn: "Faça o retorno",
  straight: GO_STRAIGHT,
};

/** Instrução curta em português a partir da manobra do OSRM. */
export function instructionFor(maneuver: OsrmManeuver, name: string): string {
  const along = name ? ` na ${name}` : "";
  const onto = name ? ` para a ${name}` : "";
  switch (maneuver.type) {
    case "depart":
      return `Comece a caminhar${along}`;
    case "arrive":
      return "Você chegou ao ponto de acolhimento";
    case "roundabout":
    case "rotary":
      return `Entre na rotatória${onto}`;
    case "continue":
    case "new name":
      return `Continue${along}`;
    default:
      return `${TURN[maneuver.modifier ?? "straight"] ?? GO_STRAIGHT}${onto}`;
  }
}

function toStep(step: OsrmStep): RouteStep {
  const [lng = 0, lat = 0] = step.maneuver?.location ?? [];
  return { instruction: instructionFor(step.maneuver ?? {}, step.name ?? ""), distanceM: Math.round(step.distance ?? 0), lat, lng };
}

/** Converte a resposta do OSRM (geometries=geojson, steps=true). null se não houver rota. */
export function parseOsrm(body: unknown): Route | null {
  const osrm = body as OsrmBody | null;
  const route = osrm?.code === "Ok" ? osrm.routes?.[0] : undefined;
  const coordinates = route?.geometry?.coordinates ?? [];
  if (!route || coordinates.length < 2) return null;
  return {
    distanceM: Math.round(route.distance),
    // O perfil a pé do OSRM costuma ser otimista; usa o maior entre ele e a velocidade média.
    durationS: Math.round(Math.max(route.duration, route.distance / WALKING_SPEED_MPS)),
    path: coordinates.map(([lng, lat]) => [lat, lng] as [number, number]),
    steps: (route.legs ?? []).flatMap((leg) => (leg.steps ?? []).map(toStep)),
    approximate: false,
  };
}

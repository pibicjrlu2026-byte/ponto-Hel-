import { apiRequest } from "@/shared/api/client";
import type { Coordinates } from "@/shared/geo/geo";
import type { WalkingRoute } from "../domain/route";

type ApiRoute = {
  distanceM: number;
  durationS: number;
  approximate: boolean;
  path: [number, number][];
  steps: { instruction: string; distanceM: number; lat: number; lng: number }[];
};

const ROUTE_TIMEOUT_MS = 8000;
const toApi = (c: Coordinates) => ({ lat: c.latitude, lng: c.longitude });

/** Rota a pé pelas ruas. A posição vai no corpo, nunca na URL. */
export async function fetchRouteFromApi(from: Coordinates, to: Coordinates): Promise<WalkingRoute> {
  const r = await apiRequest<ApiRoute>("/api/route", { method: "POST", timeoutMs: ROUTE_TIMEOUT_MS, body: { from: toApi(from), to: toApi(to) } });
  return {
    distanceM: r.distanceM,
    durationS: r.durationS,
    approximate: r.approximate,
    path: r.path.map(([latitude, longitude]) => ({ latitude, longitude })),
    steps: r.steps.map((s) => ({ instruction: s.instruction, distanceM: s.distanceM, at: { latitude: s.lat, longitude: s.lng } })),
  };
}

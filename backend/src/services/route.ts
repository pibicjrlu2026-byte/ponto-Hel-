import { distanceMeters, type Coords } from "../domain/geo.js";
import type { RouteProvider } from "../domain/ports.js";
import { MAX_ROUTE_KM, roundCoord, straightLine, type Route } from "../domain/route.js";

export class RouteError extends Error {}

/** Planeja a rota a pé até o ponto. Se o provedor falhar, devolve a linha reta. */
export class PlanWalkingRoute {
  constructor(private readonly provider: RouteProvider) {}

  async execute(from: Coords, to: Coords): Promise<Route> {
    if (distanceMeters(from, to) > MAX_ROUTE_KM * 1000) throw new RouteError("longe_demais");
    try {
      const route = await this.provider.walking(roundCoord(from), roundCoord(to));
      if (route) return route;
    } catch {
      // segue para a linha reta
    }
    return straightLine(from, to);
  }
}

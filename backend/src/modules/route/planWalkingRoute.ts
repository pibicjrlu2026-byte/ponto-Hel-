import type { Coords } from "../../shared/geo.js";
import type { RouteProvider } from "./ports.js";
import { isTooFarToWalk, roundCoord, straightLine, type Route } from "./route.js";

export class RouteTooFarError extends Error {
  constructor() {
    super("Destino longe demais para uma rota a pé");
  }
}

/** Planeja a rota a pé até o ponto. Se o provedor falhar, devolve a linha reta. */
export class PlanWalkingRoute {
  constructor(private readonly provider: RouteProvider) {}

  async execute(from: Coords, to: Coords): Promise<Route> {
    if (isTooFarToWalk(from, to)) throw new RouteTooFarError();
    const route = await this.provider.walking(roundCoord(from), roundCoord(to)).catch(() => null);
    return route ?? straightLine(from, to);
  }
}

import type { Coords } from "../../shared/geo.js";
import type { Route } from "./route.js";

/** Provedor de rotas a pé; null quando não encontra caminho. */
export interface RouteProvider {
  walking(from: Coords, to: Coords): Promise<Route | null>;
}

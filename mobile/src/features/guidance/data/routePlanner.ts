import { withFallback } from "@/shared/async/withFallback";
import { isValidCoordinates, type Coordinates } from "@/shared/geo/geo";
import { straightRoute, type WalkingRoute } from "../domain/route";
import { fetchRouteFromApi } from "./routeApi";

export type RoutePlanner = (from: Coordinates, to: Coordinates) => Promise<WalkingRoute>;

/** Rota pelas ruas com a fonte dada; sem internet ou se ela falhar, linha reta. */
export function createRoutePlanner(streetRoute: RoutePlanner): RoutePlanner {
  const plan = withFallback(streetRoute, straightRoute);
  return async (from, to) => {
    if (!isValidCoordinates(from) || !isValidCoordinates(to)) throw new Error("Localização inválida");
    return plan(from, to);
  };
}

export const planRoute = createRoutePlanner(fetchRouteFromApi);

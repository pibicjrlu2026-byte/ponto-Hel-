import type { Coords } from "../domain/geo.js";
import type { RouteProvider } from "../domain/ports.js";
import { parseOsrm, type Route } from "../domain/route.js";

/**
 * Rotas a pé do servidor OSRM da FOSSGIS (dados OpenStreetMap, sem chave).
 * Troque OSRM_URL para um servidor próprio quando o uso crescer.
 */
export class OsrmRouteProvider implements RouteProvider {
  constructor(
    private readonly baseUrl = process.env.OSRM_URL ?? "https://routing.openstreetmap.de/routed-foot",
    private readonly timeoutMs = 6000,
  ) {}

  async walking(from: Coords, to: Coords): Promise<Route | null> {
    const url = `${this.baseUrl}/route/v1/foot/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url, {
      headers: { "User-Agent": "ponto-helo-api (projeto PIBIC Jr; https://github.com/pibicjrlu2026-byte/ponto-Hel-)" },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!res.ok) return null;
    return parseOsrm(await res.json());
  }
}

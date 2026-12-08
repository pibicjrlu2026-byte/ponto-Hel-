import type { Coords } from "../../../shared/geo.js";
import type { RouteProvider } from "../ports.js";
import type { Route } from "../route.js";
import { parseOsrm } from "./osrmResponse.js";

const DEFAULT_OSRM_URL = "https://routing.openstreetmap.de/routed-foot";
const REQUEST_TIMEOUT_MS = 6000;
const USER_AGENT = "ponto-helo-api (projeto PIBIC Jr; https://github.com/pibicjrlu2026-byte/ponto-Hel-)";

/**
 * Servidor OSRM da FOSSGIS (dados OpenStreetMap, sem chave). Troque OSRM_URL
 * para um servidor próprio quando o uso crescer.
 */
export class OsrmRouteProvider implements RouteProvider {
  constructor(
    private readonly baseUrl = process.env.OSRM_URL ?? DEFAULT_OSRM_URL,
    private readonly timeoutMs = REQUEST_TIMEOUT_MS,
  ) {}

  async walking(from: Coords, to: Coords): Promise<Route | null> {
    const url = `${this.baseUrl}/route/v1/foot/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(this.timeoutMs) });
    if (!res.ok) return null;
    return parseOsrm(await res.json());
  }
}

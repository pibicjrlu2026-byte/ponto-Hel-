import type { Clock } from "../../../shared/clock.js";
import type { Coords } from "../../../shared/geo.js";
import type { RouteProvider } from "../ports.js";
import type { Route } from "../route.js";

/** Curto de propósito: poupa o servidor público de rotas sem guardar por onde alguém andou. */
export const ROUTE_CACHE_MS = 10 * 60_000;
const MAX_ENTRIES = 200;

/**
 * Cache na memória da função, por par origem e destino já arredondados (~11 m).
 * Só guarda rota encontrada: falha ou "sem caminho" é perguntada de novo.
 */
export class CachedRouteProvider implements RouteProvider {
  private readonly entries = new Map<string, { route: Route; expiresAt: number }>();

  constructor(
    private readonly inner: RouteProvider,
    private readonly clock: Clock,
    private readonly maxEntries = MAX_ENTRIES,
  ) {}

  async walking(from: Coords, to: Coords): Promise<Route | null> {
    this.dropExpired();
    const key = `${from.lat},${from.lng};${to.lat},${to.lng}`;
    const hit = this.entries.get(key);
    if (hit) return hit.route;
    const route = await this.inner.walking(from, to);
    if (route) this.keep(key, route);
    return route;
  }

  /** O Map guarda a ordem de entrada e o prazo é igual para todas: as vencidas são as primeiras. */
  private dropExpired(): void {
    const now = this.clock.now();
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt > now) return;
      this.entries.delete(key);
    }
  }

  private keep(key: string, route: Route): void {
    this.entries.delete(key);
    const oldest = this.entries.keys().next();
    if (this.entries.size >= this.maxEntries && !oldest.done) this.entries.delete(oldest.value);
    this.entries.set(key, { route, expiresAt: this.clock.now() + ROUTE_CACHE_MS });
  }
}

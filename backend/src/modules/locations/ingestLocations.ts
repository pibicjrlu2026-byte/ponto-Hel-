import type { Clock } from "../../shared/clock.js";
import type { AlertTrail } from "../alerts/ports.js";
import { filterBatch, type RejectionCounts } from "./fix.js";
import type { LastLocationRepository } from "./ports.js";

/** Janela em que um alerta aberto ainda recebe a localização da pessoa. */
export const TRACKING_WINDOW_MS = 2 * 60 * 60_000;

export type IngestLocationsResult = { accepted: number; rejected: RejectionCounts; alerts: number };

/**
 * Recebe um lote de leituras de GPS, descarta as implausíveis e, se houver
 * alerta aberto, acrescenta o trajeto a ele.
 */
export class IngestLocations {
  constructor(
    private readonly locations: LastLocationRepository,
    private readonly trail: AlertTrail,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string, batch: unknown[]): Promise<IngestLocationsResult> {
    const now = this.clock.now();
    const { accepted, rejected } = filterBatch(batch, now, await this.locations.last(uid));
    const latest = accepted.at(-1);
    if (!latest) return { accepted: 0, rejected, alerts: 0 };
    await this.locations.save(uid, latest);
    const open = await this.trail.openAlertIdsFrom(uid, now - TRACKING_WINDOW_MS);
    await Promise.all(open.map((id) => this.trail.appendLocations(id, accepted)));
    return { accepted: accepted.length, rejected, alerts: open.length };
  }
}

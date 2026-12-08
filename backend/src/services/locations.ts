import { filterBatch, type Fix, type Rejection } from "../domain/location.js";
import type { AlertsStore, Clock, LocationStore } from "../domain/ports.js";

/** Janela em que um alerta aberto ainda recebe a localização da pessoa. */
export const TRACKING_WINDOW_MS = 2 * 60 * 60_000;

/**
 * Recebe um lote de leituras de GPS, descarta as implausíveis e, se houver
 * alerta aberto, acrescenta o trajeto a ele. A regra fica no servidor.
 */
export class IngestLocations {
  constructor(
    private readonly locations: LocationStore,
    private readonly alerts: AlertsStore,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string, batch: unknown[]): Promise<{ accepted: number; rejected: Partial<Record<Rejection, number>>; alerts: number }> {
    const now = this.clock.now();
    const { accepted, rejected } = filterBatch(batch, now, await this.locations.last(uid));
    const latest: Fix | undefined = accepted[accepted.length - 1];
    if (!latest) return { accepted: 0, rejected, alerts: 0 };
    await this.locations.save(uid, latest);
    const open = await this.alerts.openAlertIdsFrom(uid, now - TRACKING_WINDOW_MS);
    await Promise.all(open.map((id) => this.alerts.appendLocations(id, accepted)));
    return { accepted: accepted.length, rejected, alerts: open.length };
  }
}

import type { Clock } from "../../shared/clock.js";
import type { RetentionStore } from "./ports.js";
import { alertCutoff, anonymizeAlert, LAST_LOCATION_TTL_MS } from "./retention.js";

/** Lido por vez; com o teto por execução, a rotina cabe no tempo de uma função. */
export const RETENTION_PAGE = 100;
export const RETENTION_MAX_PER_RUN = 1_000;

export type RetentionStep = "alerts" | "lastLocations" | "notifications" | "invites" | "researcherCodes" | "adminInvites" | "cancellations" | "pointDrafts";

export type RetentionReport = {
  alertsAnonymized: number;
  trackPointsDeleted: number;
  lastLocationsDeleted: number;
  notificationsDeleted: number;
  invitesDeleted: number;
  researcherCodesDeleted: number;
  adminInvitesDeleted: number;
  cancellationsDeleted: number;
  pointDraftsDeleted: number;
  /** false quando bateu o teto: o restante sai na próxima execução diária. */
  complete: boolean;
  failed: RetentionStep[];
};

export type StepLogger = (step: RetentionStep, error: unknown) => void;

/**
 * Rotina diária de retenção (LGPD, issue #77): anonimiza alertas vencidos e apaga
 * localização parada, registros de envio antigos e convites/códigos vencidos. Cada etapa roda mesmo se outra
 * falhar; é idempotente, então repetir a execução não estraga nada.
 */
export class ApplyRetention {
  constructor(
    private readonly store: RetentionStore,
    private readonly clock: Clock,
    private readonly logStepError: StepLogger = (step, e) => console.error(`[retenção] falha em ${step}`, e),
  ) {}

  async execute(): Promise<RetentionReport> {
    const now = this.clock.now();
    const report: RetentionReport = { alertsAnonymized: 0, trackPointsDeleted: 0, lastLocationsDeleted: 0, notificationsDeleted: 0, invitesDeleted: 0, researcherCodesDeleted: 0, adminInvitesDeleted: 0, cancellationsDeleted: 0, pointDraftsDeleted: 0, complete: true, failed: [] };
    const steps: [RetentionStep, () => Promise<boolean>][] = [
      ["alerts", () => this.anonymizeAlerts(alertCutoff(now), report)],
      ["lastLocations", () => this.deleteLastLocations(now - LAST_LOCATION_TTL_MS, report)],
      ["notifications", () => this.deleteNotifications(alertCutoff(now), report)],
      ["invites", () => this.deleteInvites(now, report)],
      ["researcherCodes", () => this.deleteResearcherCodes(now, report)],
      ["adminInvites", () => this.deleteAdminInvites(now, report)],
      ["cancellations", () => this.deleteCancellations(now, report)],
      ["pointDrafts", () => this.deletePointDrafts(now, report)],
    ];
    for (const [step, run] of steps) {
      try {
        if (!(await run())) report.complete = false;
      } catch (e) {
        report.failed.push(step);
        this.logStepError(step, e);
      }
    }
    return report;
  }

  /** Cada função devolve true quando não sobrou nada vencido. */
  private async anonymizeAlerts(cutoff: number, report: RetentionReport): Promise<boolean> {
    return this.drain(
      () => this.store.alertsCreatedBefore(cutoff, RETENTION_PAGE),
      async (alerts) => {
        for (const alert of alerts) {
          report.trackPointsDeleted += await this.store.replaceWithSummary(alert.id, anonymizeAlert(alert));
          report.alertsAnonymized++;
        }
      },
    );
  }

  private async deleteLastLocations(cutoff: number, report: RetentionReport): Promise<boolean> {
    return this.drain(
      () => this.store.lastLocationsUpdatedBefore(cutoff, RETENTION_PAGE),
      async (uids) => {
        for (const uid of uids) await this.store.deleteLastLocation(uid);
        report.lastLocationsDeleted += uids.length;
      },
    );
  }

  private async deleteNotifications(cutoff: number, report: RetentionReport): Promise<boolean> {
    return this.drain(
      () => this.store.notificationsCreatedBefore(cutoff, RETENTION_PAGE),
      async (ids) => {
        await this.store.deleteNotifications(ids);
        report.notificationsDeleted += ids.length;
      },
    );
  }

  private async deleteInvites(now: number, report: RetentionReport): Promise<boolean> {
    return this.drain(
      () => this.store.invitesExpiredBefore(now, RETENTION_PAGE),
      async (codes) => {
        await this.store.deleteInvites(codes);
        report.invitesDeleted += codes.length;
      },
    );
  }

  private async deleteResearcherCodes(now: number, report: RetentionReport): Promise<boolean> {
    return this.drain(
      () => this.store.researcherCodesExpiredBefore(now, RETENTION_PAGE),
      async (ids) => {
        await this.store.deleteResearcherCodes(ids);
        report.researcherCodesDeleted += ids.length;
      },
    );
  }

  private async deleteAdminInvites(now: number, report: RetentionReport): Promise<boolean> {
    return this.drain(
      () => this.store.adminInvitesExpiredBefore(now, RETENTION_PAGE),
      async (ids) => {
        await this.store.deleteAdminInvites(ids);
        report.adminInvitesDeleted += ids.length;
      },
    );
  }

  private async deleteCancellations(now: number, report: RetentionReport): Promise<boolean> {
    return this.drain(
      () => this.store.cancellationsExpiredBefore(now, RETENTION_PAGE),
      async (ids) => {
        await this.store.deleteCancellations(ids);
        report.cancellationsDeleted += ids.length;
      },
    );
  }

  private async deletePointDrafts(now: number, report: RetentionReport): Promise<boolean> {
    return this.drain(
      () => this.store.pointDraftsExpiredBefore(now, RETENTION_PAGE),
      async (ids) => {
        await this.store.deletePointDrafts(ids);
        report.pointDraftsDeleted += ids.length;
      },
    );
  }

  private async drain<T>(next: () => Promise<T[]>, handle: (page: T[]) => Promise<void>): Promise<boolean> {
    for (let done = 0; done < RETENTION_MAX_PER_RUN; ) {
      const page = await next();
      if (page.length === 0) return true;
      await handle(page);
      done += page.length;
      if (page.length < RETENTION_PAGE) return true;
    }
    return false;
  }
}

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApplyRetention, RETENTION_MAX_PER_RUN } from "../../../src/modules/retention/applyRetention.js";
import type { RetentionStore } from "../../../src/modules/retention/ports.js";
import { alertCutoff, anonymizeAlert, LAST_LOCATION_TTL_MS, type AlertRecord, type AnonymizedAlert } from "../../../src/modules/retention/retention.js";
import { DAY, fixedClock, NOW } from "../../support/fakes.js";

/** Banco em memória da rotina de retenção. */
class MemoryRetentionStore implements RetentionStore {
  alerts = new Map<string, AlertRecord>();
  summaries = new Map<string, AnonymizedAlert>();
  tracks = new Map<string, number>();
  lastLocations = new Map<string, number>();
  notifications = new Map<string, number>();
  invites = new Map<string, number>();
  researcherCodes = new Map<string, number>();
  adminInvites = new Map<string, number>();
  cancellations = new Map<string, number>();
  pointDrafts = new Map<string, number>();
  failOn: string | null = null;

  async alertsCreatedBefore(cutoff: number, limit: number) {
    this.fail("alerts");
    return [...this.alerts.values()].filter((a) => a.createdAt < cutoff).slice(0, limit);
  }
  async replaceWithSummary(id: string, summary: AnonymizedAlert) {
    const deleted = this.tracks.get(id) ?? 0;
    this.tracks.delete(id);
    this.alerts.delete(id);
    this.summaries.set(id, summary);
    return deleted;
  }
  async lastLocationsUpdatedBefore(cutoff: number, limit: number) {
    this.fail("lastLocations");
    return [...this.lastLocations].filter(([, at]) => at < cutoff).map(([uid]) => uid).slice(0, limit);
  }
  async deleteLastLocation(uid: string) { this.lastLocations.delete(uid); }
  async notificationsCreatedBefore(cutoff: number, limit: number) {
    return [...this.notifications].filter(([, at]) => at < cutoff).map(([id]) => id).slice(0, limit);
  }
  async deleteNotifications(ids: string[]) { for (const id of ids) this.notifications.delete(id); }
  async invitesExpiredBefore(cutoff: number, limit: number) {
    return [...this.invites].filter(([, at]) => at < cutoff).map(([code]) => code).slice(0, limit);
  }
  async deleteInvites(codes: string[]) { for (const c of codes) this.invites.delete(c); }
  async researcherCodesExpiredBefore(cutoff: number, limit: number) {
    return [...this.researcherCodes].filter(([, expiresAt]) => expiresAt < cutoff).map(([id]) => id).slice(0, limit);
  }
  async deleteResearcherCodes(ids: string[]) { for (const id of ids) this.researcherCodes.delete(id); }
  async adminInvitesExpiredBefore(cutoff: number, limit: number) {
    return [...this.adminInvites].filter(([, expiresAt]) => expiresAt < cutoff).map(([id]) => id).slice(0, limit);
  }
  async deleteAdminInvites(ids: string[]) { for (const id of ids) this.adminInvites.delete(id); }
  async cancellationsExpiredBefore(cutoff: number, limit: number) {
    return [...this.cancellations].filter(([, at]) => at < cutoff).map(([id]) => id).slice(0, limit);
  }
  async deleteCancellations(ids: string[]) { for (const id of ids) this.cancellations.delete(id); }
  async pointDraftsExpiredBefore(cutoff: number, limit: number) {
    return [...this.pointDrafts].filter(([, at]) => at < cutoff).map(([id]) => id).slice(0, limit);
  }
  async deletePointDrafts(ids: string[]) { for (const id of ids) this.pointDrafts.delete(id); }
  private fail(step: string) { if (this.failOn === step) throw new Error(`falha simulada em ${step}`); }
}

const YEAR = 365 * DAY;
const alert = (id: string, createdAt: number, over: Partial<AlertRecord> = {}): AlertRecord => ({
  id, createdAt, toType: "company", toUid: "loja", status: "closed", outcomeType: "acolhida", closedAt: createdAt + 25 * 60_000, ...over,
});

describe("retenção: regras", () => {
  it("corte de 12 meses no calendário", () => {
    assert.equal(new Date(alertCutoff(NOW)).toISOString(), "2025-12-08T12:00:00.000Z");
  });
  it("o resumo não tem dado pessoal e guarda só o agregado", () => {
    const summary = anonymizeAlert(alert("a", Date.UTC(2025, 2, 31, 23, 50)));
    assert.deepEqual(summary, { anonymized: true, createdMonth: "2025-03", toType: "company", pointId: "loja", status: "closed", outcomeType: "acolhida", minutesToClose: 25 });
  });
  it("alerta para contato não guarda o uid do contato", () => {
    const summary = anonymizeAlert(alert("a", NOW - 2 * YEAR, { toType: "contact", toUid: "bia", status: "open", outcomeType: null, closedAt: null }));
    assert.equal(summary.pointId, null);
    assert.equal(summary.minutesToClose, null);
    assert.ok(!JSON.stringify(summary).includes("bia"));
  });
});

describe("retenção: rotina diária", () => {
  it("anonimiza só os alertas vencidos e apaga dados expirados", async () => {
    const store = new MemoryRetentionStore();
    store.alerts.set("velho", alert("velho", NOW - YEAR - 10 * DAY));
    store.alerts.set("novo", alert("novo", NOW - 30 * DAY));
    store.tracks.set("velho", 7);
    store.lastLocations.set("ana", NOW - LAST_LOCATION_TTL_MS - 1);
    store.lastLocations.set("bia", NOW - 60_000);
    store.notifications.set("n-velho", NOW - 2 * YEAR);
    store.notifications.set("n-novo", NOW - DAY);
    store.invites.set("VENCIDO2", NOW - 60_000);
    store.invites.set("VALIDO23", NOW + DAY);
    store.researcherCodes.set("code-expired", NOW - 1);
    store.researcherCodes.set("code-valid", NOW + DAY);
    store.adminInvites.set("invite-expired", NOW - 1);
    store.adminInvites.set("invite-valid", NOW + DAY);
    store.cancellations.set("vencido", NOW - 1);
    store.cancellations.set("valido", NOW + DAY);

    const report = await new ApplyRetention(store, fixedClock).execute();

    assert.deepEqual(report, { alertsAnonymized: 1, trackPointsDeleted: 7, lastLocationsDeleted: 1, notificationsDeleted: 1, invitesDeleted: 1, researcherCodesDeleted: 1, adminInvitesDeleted: 1, cancellationsDeleted: 1, pointDraftsDeleted: 0, complete: true, failed: [] });
    assert.deepEqual([...store.alerts.keys()], ["novo"]);
    assert.deepEqual([...store.summaries.keys()], ["velho"]);
    assert.deepEqual([...store.lastLocations.keys()], ["bia"]);
    assert.deepEqual([...store.notifications.keys()], ["n-novo"]);
    assert.deepEqual([...store.invites.keys()], ["VALIDO23"]);
    assert.deepEqual([...store.researcherCodes.keys()], ["code-valid"]);
    assert.deepEqual([...store.adminInvites.keys()], ["invite-valid"]);
  });
  it("rodar de novo não muda nada", async () => {
    const store = new MemoryRetentionStore();
    store.alerts.set("velho", alert("velho", NOW - 2 * YEAR));
    const retention = new ApplyRetention(store, fixedClock);
    await retention.execute();
    const again = await retention.execute();
    assert.equal(again.alertsAnonymized, 0);
    assert.equal(store.summaries.size, 1);
  });
  it("para no teto por execução e avisa que ficou incompleta", async () => {
    const store = new MemoryRetentionStore();
    for (let i = 0; i < RETENTION_MAX_PER_RUN + 50; i++) store.alerts.set(`a${i}`, alert(`a${i}`, NOW - 2 * YEAR));
    const report = await new ApplyRetention(store, fixedClock).execute();
    assert.equal(report.alertsAnonymized, RETENTION_MAX_PER_RUN);
    assert.equal(report.complete, false);
  });
  it("uma etapa com erro não impede as outras", async () => {
    const store = new MemoryRetentionStore();
    store.failOn = "lastLocations";
    store.alerts.set("velho", alert("velho", NOW - 2 * YEAR));
    store.notifications.set("n", NOW - 2 * YEAR);
    const logged: string[] = [];
    const report = await new ApplyRetention(store, fixedClock, (step) => logged.push(step)).execute();
    assert.deepEqual(report.failed, ["lastLocations"]);
    assert.deepEqual(logged, ["lastLocations"]);
    assert.equal(report.alertsAnonymized, 1);
    assert.equal(report.notificationsDeleted, 1);
  });
});

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { ApplyRetention } from "../../../src/modules/retention/applyRetention.js";
import { FirestoreRetentionStore } from "../../../src/modules/retention/infra/firestoreRetentionStore.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { DAY, fixedClock, NOW } from "../../support/fakes.js";

const ts = (ms: number) => Timestamp.fromMillis(ms);
const OLD = NOW - 400 * DAY;

let fake: FakeFirestore;
beforeEach(() => {
  fake = new FakeFirestore(() => NOW);
});

describe("retenção no Firestore", () => {
  it("troca o alerta antigo pelo resumo e apaga o trajeto", async () => {
    fake.store.set("alerts/k1_loja", {
      fromUid: "ana", fromName: "Ana", toType: "company", toUid: "loja", lat: -9.5, lng: -35.7, status: "closed",
      outcome: "Ana foi acolhida e a família buscou", outcomeType: "familia", source: "api",
      createdAt: ts(OLD), closedAt: ts(OLD + 40 * 60_000), locationAt: ts(OLD),
    });
    fake.store.set("alertSenders/k1_loja", { fromUid: "ana", toType: "company", createdAt: ts(OLD) });
    fake.store.set("alerts/k1_loja/locations/l1", { lat: -9.5, lng: -35.7 });
    fake.store.set("alerts/k1_loja/locations/l2", { lat: -9.6, lng: -35.7 });
    fake.store.set("alerts/k2_bia", { fromUid: "ana", fromName: "Ana", toType: "contact", toUid: "bia", status: "open", createdAt: ts(NOW - DAY) });
    fake.store.set("alerts/k2_bia/locations/l1", { lat: -9.5, lng: -35.7 });

    const report = await new ApplyRetention(new FirestoreRetentionStore(fake.asFirestore()), fixedClock).execute();

    assert.equal(report.alertsAnonymized, 1);
    assert.equal(report.trackPointsDeleted, 2);
    assert.deepEqual(fake.store.get("alerts/k1_loja"), {
      anonymized: true, createdMonth: "2025-11", toType: "company", pointId: "loja", status: "closed", outcomeType: "familia", minutesToClose: 40, anonymizedAt: ts(NOW),
    });
    assert.equal(fake.store.has("alerts/k1_loja/locations/l1"), false);
    assert.equal(fake.store.has("alertSenders/k1_loja"), false, "some quem enviou");
    // O alerta recente fica intacto, com o trajeto.
    assert.equal(fake.store.get("alerts/k2_bia")?.fromName, "Ana");
    assert.equal(fake.store.has("alerts/k2_bia/locations/l1"), true);
  });
  it("apaga a última localização parada, os registros de envio antigos e os convites vencidos", async () => {
    fake.store.set("invites/ABCDEFGH", { fromUid: "ana", fromName: "Ana", expiresAt: ts(NOW - 60_000) });
    fake.store.set("invites/JKLMNPQR", { fromUid: "ana", fromName: "Ana", expiresAt: ts(NOW + DAY) });
    fake.store.set("users/ana/private/location", { lat: -9.5, lng: -35.7, updatedAt: ts(NOW - 2 * DAY) });
    fake.store.set("users/bia/private/location", { lat: -9.5, lng: -35.7, updatedAt: ts(NOW - 60_000) });
    fake.store.set("users/ana", { name: "Ana", createdAt: ts(OLD) });
    fake.store.set("notifications/n1", { alertId: "k1_loja", toUid: "loja", createdAt: ts(OLD) });
    fake.store.set("notifications/n2", { alertId: "k2_bia", toUid: "bia", createdAt: ts(NOW - DAY) });

    const report = await new ApplyRetention(new FirestoreRetentionStore(fake.asFirestore()), fixedClock).execute();

    assert.equal(report.lastLocationsDeleted, 1);
    assert.equal(report.notificationsDeleted, 1);
    assert.equal(report.invitesDeleted, 1);
    assert.deepEqual([...fake.store.keys()].filter((k) => k.startsWith("invites/")), ["invites/JKLMNPQR"]);
    assert.equal(fake.store.has("users/ana/private/location"), false);
    assert.equal(fake.store.has("users/bia/private/location"), true);
    assert.equal(fake.store.has("users/ana"), true, "o perfil não é tocado");
    assert.deepEqual([...fake.store.keys()].filter((k) => k.startsWith("notifications/")), ["notifications/n2"]);
  });
});

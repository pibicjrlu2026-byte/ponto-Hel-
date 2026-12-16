import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CancelAlerts } from "../../../src/modules/alerts/cancelAlerts.js";
import type { CancellationStore } from "../../../src/modules/alerts/cancellation.js";
import { CreateAlerts } from "../../../src/modules/alerts/createAlerts.js";
import { IngestLocations } from "../../../src/modules/locations/ingestLocations.js";
import { fixedClock, fixNearShop as fix, NOW, seededDb } from "../../support/fakes.js";

const noCancellations = {} as CancellationStore; // sem askReason, nada é registrado

describe("CancelAlerts (issue #146)", () => {
  it("encerra só os alertas do pedido e para de anexar o trajeto", async () => {
    const db = seededDb();
    const create = new CreateAlerts(db, db, db, db, fixedClock);
    await create.execute({ uid: "ana", key: "pedido-0001", fix: fix(), includeContacts: true, includeNearestPoint: true });
    await create.execute({ uid: "ana", key: "pedido-0002", fix: fix({ recordedAt: NOW - 500 }), includeContacts: false, includeNearestPoint: true });
    const ingest = new IngestLocations(db, db, fixedClock);
    await ingest.execute("ana", [fix({ recordedAt: NOW - 400 })]);
    assert.ok(db.tracks.has("pedido-0001_loja"));

    assert.deepEqual(await new CancelAlerts(db, noCancellations, fixedClock).execute("ana", "pedido-0001"), { closed: 2, reasonAsked: false });
    assert.equal(db.alerts.get("pedido-0001_loja")?.status, "closed");
    assert.equal(db.alerts.get("pedido-0001_bia")?.status, "closed");
    assert.equal(db.alerts.get("pedido-0002_loja")?.status, "open");
    assert.equal(db.tracks.has("pedido-0001_loja"), false, "trajeto apagado");

    const after = await ingest.execute("ana", [fix({ recordedAt: NOW - 300, lat: -9.5619 })]);
    assert.equal(after.alerts, 1, "só o pedido ainda aberto recebe o trajeto");
  });
  it("sem chave encerra todos os abertos; de outra pessoa não encerra nada", async () => {
    const db = seededDb();
    await new CreateAlerts(db, db, db, db, fixedClock).execute({ uid: "ana", key: "pedido-0003", fix: fix(), includeContacts: true, includeNearestPoint: true });
    assert.deepEqual(await new CancelAlerts(db, noCancellations, fixedClock).execute("bia", null), { closed: 0, reasonAsked: false });
    assert.deepEqual(await new CancelAlerts(db, noCancellations, fixedClock).execute("ana", null), { closed: 2, reasonAsked: false });
    assert.deepEqual(await new CancelAlerts(db, noCancellations, fixedClock).execute("ana", null), { closed: 0, reasonAsked: false });
  });
});

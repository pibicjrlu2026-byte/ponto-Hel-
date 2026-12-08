import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { CreateAlerts } from "../../../src/modules/alerts/createAlerts.js";
import { IngestLocations } from "../../../src/modules/locations/ingestLocations.js";
import { fixedClock, fixNearShop as fix, MemoryDb, NOW, seededDb } from "../../support/fakes.js";

let db: MemoryDb;
beforeEach(() => {
  db = seededDb();
});

describe("IngestLocations", () => {
  it("guarda a última leitura válida e anexa ao alerta aberto", async () => {
    await new CreateAlerts(db, db, db, db, fixedClock).execute({ uid: "ana", key: "pedido-0006", fix: fix({ recordedAt: NOW - 120_000 }), includeContacts: false, includeNearestPoint: true });
    const r = await new IngestLocations(db, db, fixedClock).execute("ana", [fix({ recordedAt: NOW - 60_000 }), fix({ recordedAt: NOW - 30_000, lat: 0 }), fix({ recordedAt: NOW - 1000, lat: -9.5615 })]);
    assert.equal(r.accepted, 2);
    assert.deepEqual(r.rejected, { salto: 1 });
    assert.equal(r.alerts, 1);
    assert.equal(db.tracks.get("pedido-0006_loja")?.length, 2);
    assert.equal(db.lastFix.get("ana")?.lat, -9.5615);
  });
  it("lote só com leituras ruins não muda nada", async () => {
    const r = await new IngestLocations(db, db, fixedClock).execute("ana", [{ lat: 1 }]);
    assert.deepEqual(r, { accepted: 0, rejected: { formato: 1 }, alerts: 0 });
  });
});

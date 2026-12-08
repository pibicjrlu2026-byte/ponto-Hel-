import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { AlertRejectedError, CreateAlerts } from "../../../src/modules/alerts/createAlerts.js";
import { fixedClock, fixNearShop as fix, MemoryDb, NOW, point, seededDb } from "../../support/fakes.js";

let db: MemoryDb;
beforeEach(() => {
  db = seededDb();
});

const create = () => new CreateAlerts(db, db, db, db, fixedClock);
const rejectedWith = (reason: string) => (e: unknown) => e instanceof AlertRejectedError && e.reason === reason;

describe("CreateAlerts", () => {
  it("alerta o ponto mais próximo e os contatos, sem duplicar", async () => {
    const r = await create().execute({ uid: "ana", key: "pedido-0001", fix: fix(), includeContacts: true, includeNearestPoint: true });
    assert.deepEqual(r.created.map((a) => a.toUid).sort(), ["bia", "loja"]);
    assert.equal(r.pointId, "loja");
    const again = await create().execute({ uid: "ana", key: "pedido-0001", fix: fix({ recordedAt: NOW - 500 }), includeContacts: true, includeNearestPoint: true });
    assert.equal(again.created.length, 0);
    assert.equal(again.repeated, 2);
  });
  it("no modo GPS avisa o ponto de destino, se estiver no mapa e no raio", async () => {
    db.points.push({ ...point("destino", -9.57, -35.79), name: "Farmácia" });
    const r = await create().execute({ uid: "ana", key: "pedido-0006", fix: fix(), includeContacts: false, includeNearestPoint: true, destinationPointId: "destino" });
    assert.deepEqual(r.created.map((a) => a.toUid), ["destino"]);
    assert.equal(r.pointId, "destino");
    const longe = await create().execute({ uid: "ana", key: "pedido-0007", fix: fix(), includeContacts: false, includeNearestPoint: true, destinationPointId: "longe" });
    assert.equal(longe.pointId, "loja");
    const inexistente = await create().execute({ uid: "ana", key: "pedido-0008", fix: fix(), includeContacts: false, includeNearestPoint: true, destinationPointId: "nao-existe" });
    assert.equal(inexistente.pointId, "loja");
  });
  it("recusa sem perfil, localização inválida ou sem destinatário", async () => {
    await assert.rejects(create().execute({ uid: "x", key: "pedido-0002", fix: fix(), includeContacts: true, includeNearestPoint: true }), rejectedWith("profile_not_found"));
    await assert.rejects(create().execute({ uid: "ana", key: "pedido-0003", fix: fix({ recordedAt: NOW + 600_000 }), includeContacts: true, includeNearestPoint: true }), rejectedWith("invalid_location"));
    db.contacts.set("ana", []);
    await assert.rejects(create().execute({ uid: "ana", key: "pedido-0004", fix: fix({ lat: -5, lng: -40 }), includeContacts: true, includeNearestPoint: true }), rejectedWith("no_recipients"));
  });
});

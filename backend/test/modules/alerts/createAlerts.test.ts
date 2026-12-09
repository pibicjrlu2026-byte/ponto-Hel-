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

describe("CreateAlerts com território (issue #119)", () => {
  it("usa o raio de alerta do território onde a pessoa está", async () => {
    const { twoTerritories } = await import("../../support/territories.js");
    // Em Arapiraca o raio é 2 km: o ponto a ~3 km fica de fora; em Maceió (5 km) entraria.
    db.points = [point("arapiraca", -9.7525, -36.6611)];
    const perto = { lat: -9.7525, lng: -36.6611 + 0.0275 };
    const r = new CreateAlerts(db, db, db, db, fixedClock, twoTerritories());
    await assert.rejects(r.execute({ uid: "ana", key: "pedido-0010", fix: fix(perto), includeContacts: false, includeNearestPoint: true }), rejectedWith("no_recipients"));
    db.lastFix.clear();
    const ok = await r.execute({ uid: "ana", key: "pedido-0011", fix: fix({ lat: -9.7525, lng: -36.6611 + 0.01 }), includeContacts: false, includeNearestPoint: true });
    assert.equal(ok.pointId, "arapiraca");
  });
});

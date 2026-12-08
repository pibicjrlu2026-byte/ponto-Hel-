import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import type { Fix } from "../src/domain/location.js";
import { AlertError, CreateAlerts, DispatchNotifications } from "../src/services/alerts.js";
import { parseDevice, RegisterDevice } from "../src/services/devices.js";
import { IngestLocations } from "../src/services/locations.js";
import { ListPublicPoints } from "../src/services/points.js";
import { FakePush, MemoryDb } from "./fakes.js";

const NOW = Date.UTC(2026, 11, 8, 12);
const clock = { now: () => NOW };
const fix = (over: Partial<Fix> = {}): Fix => ({ lat: -9.5618, lng: -35.7822, accuracy: 15, recordedAt: NOW - 1000, ...over });
let db: MemoryDb;

beforeEach(() => {
  db = new MemoryDb(clock.now);
  db.profiles.set("ana", { uid: "ana", name: "Ana Souza", role: "user" });
  db.points = [
    { id: "loja", name: "Padaria", activity: null, address: null, hours: null, phone: null, lat: -9.556, lng: -35.776 },
    { id: "longe", name: "Longe", activity: null, address: null, hours: null, phone: null, lat: -9.9, lng: -35.9 },
  ];
  db.contacts.set("ana", ["bia"]);
});

const create = () => new CreateAlerts(db, db, db, db, clock);

describe("CreateAlerts", () => {
  it("alerta o ponto mais próximo e os contatos, sem duplicar", async () => {
    const r = await create().execute({ uid: "ana", key: "pedido-0001", fix: fix(), includeContacts: true, includeNearestPoint: true });
    assert.deepEqual(r.created.map((a) => a.toUid).sort(), ["bia", "loja"]);
    assert.equal(r.nearestPointId, "loja");
    const again = await create().execute({ uid: "ana", key: "pedido-0001", fix: fix({ recordedAt: NOW - 500 }), includeContacts: true, includeNearestPoint: true });
    assert.equal(again.created.length, 0);
    assert.equal(again.repeated, 2);
  });
  it("recusa sem perfil, localização inválida ou sem destinatário", async () => {
    await assert.rejects(create().execute({ uid: "x", key: "pedido-0002", fix: fix(), includeContacts: true, includeNearestPoint: true }), (e: AlertError) => e.status === 403);
    await assert.rejects(create().execute({ uid: "ana", key: "pedido-0003", fix: fix({ recordedAt: NOW + 600_000 }), includeContacts: true, includeNearestPoint: true }), (e: AlertError) => e.status === 422);
    db.contacts.set("ana", []);
    await assert.rejects(create().execute({ uid: "ana", key: "pedido-0004", fix: fix({ lat: -5, lng: -40 }), includeContacts: true, includeNearestPoint: true }), (e: AlertError) => e.status === 404);
  });
});

describe("DispatchNotifications", () => {
  it("envia push e apaga token que não existe mais", async () => {
    db.devices.set("loja", [{ deviceId: "d1", platform: "android", token: "token-valido-123456789" }, { deviceId: "d2", platform: "android", token: "token-velho-1234567890" }]);
    const push = new FakePush(new Set(["token-velho-1234567890"]));
    const r = await create().execute({ uid: "ana", key: "pedido-0005", fix: fix(), includeContacts: true, includeNearestPoint: true });
    await new DispatchNotifications(db, push, db).execute(r.created);
    assert.equal(push.sent.length, 1);
    assert.equal(push.sent[0]?.title, "Pedido de ajuda no seu ponto");
    assert.deepEqual(db.devices.get("loja")?.map((d) => d.deviceId), ["d1"]);
    const logLoja = db.logs.find((l) => l.alertId.endsWith("_loja"));
    assert.deepEqual([logLoja?.sent, logLoja?.failed, logLoja?.invalidated], [1, 1, 1]);
    assert.equal(db.logs.find((l) => l.alertId.endsWith("_bia"))?.sent, 0);
  });
});

describe("IngestLocations", () => {
  it("guarda a última leitura válida e anexa ao alerta aberto", async () => {
    await create().execute({ uid: "ana", key: "pedido-0006", fix: fix({ recordedAt: NOW - 120_000 }), includeContacts: false, includeNearestPoint: true });
    const r = await new IngestLocations(db, db, clock).execute("ana", [fix({ recordedAt: NOW - 60_000 }), fix({ recordedAt: NOW - 30_000, lat: 0 }), fix({ recordedAt: NOW - 1000, lat: -9.5615 })]);
    assert.equal(r.accepted, 2);
    assert.deepEqual(r.rejected, { salto: 1 });
    assert.equal(r.alerts, 1);
    assert.equal(db.tracks.get("pedido-0006_loja")?.length, 2);
    assert.equal(db.lastFix.get("ana")?.lat, -9.5615);
  });
  it("lote só com leituras ruins não muda nada", async () => {
    const r = await new IngestLocations(db, db, clock).execute("ana", [{ lat: 1 }]);
    assert.deepEqual(r, { accepted: 0, rejected: { formato: 1 }, alerts: 0 });
  });
});

describe("dispositivos e pontos", () => {
  it("registra token por aparelho e recusa dados inválidos", async () => {
    const reg = new RegisterDevice(db);
    assert.ok(await reg.execute("ana", { deviceId: "pixel-1", platform: "android", token: "a".repeat(30) }));
    assert.ok(await reg.execute("ana", { deviceId: "pixel-1", platform: "android", token: "b".repeat(30) }));
    assert.equal(db.devices.get("ana")?.length, 1);
    assert.equal(db.devices.get("ana")?.[0]?.token, "b".repeat(30));
    assert.equal(await reg.execute("ana", { deviceId: "x", platform: "web", token: "c" }), false);
    assert.equal(parseDevice(null), null);
  });
  it("lista pontos públicos por distância", async () => {
    const r = await new ListPublicPoints(db).execute({ lat: -9.5618, lng: -35.7822 }, 5, 10);
    assert.deepEqual(r.map((p) => p.id), ["loja"]);
  });
});

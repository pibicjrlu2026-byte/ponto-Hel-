import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CreateAlerts } from "../../../src/modules/alerts/createAlerts.js";
import { DispatchNotifications } from "../../../src/modules/alerts/dispatchNotifications.js";
import { NotifyUser } from "../../../src/modules/devices/notifyUser.js";
import { FakePush, fixedClock, fixNearShop as fix, seededDb } from "../../support/fakes.js";

describe("DispatchNotifications", () => {
  it("envia push e apaga token que não existe mais", async () => {
    const db = seededDb();
    db.devices.set("loja", [{ deviceId: "d1", platform: "android", token: "token-valido-123456789" }, { deviceId: "d2", platform: "android", token: "token-velho-1234567890" }]);
    const push = new FakePush(new Set(["token-velho-1234567890"]));
    const r = await new CreateAlerts(db, db, db, db, fixedClock).execute({ uid: "ana", key: "pedido-0005", fix: fix(), includeContacts: true, includeNearestPoint: true });
    await new DispatchNotifications(new NotifyUser(db, push), db, { staffOf: async () => [] }).execute(r.created);
    assert.equal(push.sent.length, 1);
    assert.equal(push.sent[0]?.title, "Novo atendimento");
    assert.deepEqual(db.devices.get("loja")?.map((d) => d.deviceId), ["d1"]);
    const logLoja = db.logs.find((l) => l.alertId.endsWith("_loja"));
    assert.deepEqual([logLoja?.sent, logLoja?.failed, logLoja?.invalidated], [1, 1, 1]);
    assert.equal(db.logs.find((l) => l.alertId.endsWith("_bia"))?.sent, 0);
  });
  it("alerta para o ponto vai também para a equipe; alerta de contato não", async () => {
    const db = seededDb();
    db.devices.set("loja", [{ deviceId: "d1", platform: "android", token: "token-loja-1234567890" }]);
    db.devices.set("func", [{ deviceId: "d2", platform: "android", token: "token-func-1234567890" }]);
    const push = new FakePush();
    const staff = { staffOf: async (pointUid: string) => (pointUid === "loja" || pointUid === "bia" ? ["func"] : []) };
    const r = await new CreateAlerts(db, db, db, db, fixedClock).execute({ uid: "ana", key: "pedido-0006", fix: fix(), includeContacts: true, includeNearestPoint: true });
    await new DispatchNotifications(new NotifyUser(db, push), db, staff).execute(r.created);
    assert.deepEqual(push.sent.map((s) => s.tokens[0]), ["token-loja-1234567890", "token-func-1234567890"]);
    assert.deepEqual(db.logs.map((l) => [l.alertId.split("_")[1], l.toUid]), [["loja", "loja"], ["loja", "func"], ["bia", "bia"]]);
  });
  it("ponto sem dona (ponto de teste, issue #177): registra sem push e não falha", async () => {
    const db = seededDb();
    const push = new FakePush();
    const r = await new CreateAlerts(db, db, db, db, fixedClock).execute({ uid: "ana", key: "pedido-0007", fix: fix(), includeContacts: false, includeNearestPoint: true });
    assert.equal(r.pointId, "loja");
    await new DispatchNotifications(new NotifyUser(db, push), db, { staffOf: async () => [] }).execute(r.created);
    assert.equal(push.sent.length, 0);
    assert.deepEqual(db.logs.map((l) => [l.toUid, l.sent, l.failed]), [["loja", 0, 0]]);
  });
});

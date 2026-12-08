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
    await new DispatchNotifications(new NotifyUser(db, push), db).execute(r.created);
    assert.equal(push.sent.length, 1);
    assert.equal(push.sent[0]?.title, "Pedido de ajuda no seu ponto");
    assert.deepEqual(db.devices.get("loja")?.map((d) => d.deviceId), ["d1"]);
    const logLoja = db.logs.find((l) => l.alertId.endsWith("_loja"));
    assert.deepEqual([logLoja?.sent, logLoja?.failed, logLoja?.invalidated], [1, 1, 1]);
    assert.equal(db.logs.find((l) => l.alertId.endsWith("_bia"))?.sent, 0);
  });
});

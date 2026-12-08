import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isValidDeviceId, parseDevice } from "../../../src/modules/devices/device.js";
import { RegisterDevice } from "../../../src/modules/devices/registerDevice.js";
import { RemoveDevice } from "../../../src/modules/devices/removeDevice.js";
import { seededDb } from "../../support/fakes.js";

describe("dispositivos", () => {
  it("registra token por aparelho e recusa dados inválidos", async () => {
    const db = seededDb();
    const reg = new RegisterDevice(db);
    assert.ok(await reg.execute("ana", { deviceId: "pixel-1", platform: "android", token: "a".repeat(30) }));
    assert.ok(await reg.execute("ana", { deviceId: "pixel-1", platform: "android", token: "b".repeat(30) }));
    assert.equal(db.devices.get("ana")?.length, 1);
    assert.equal(db.devices.get("ana")?.[0]?.token, "b".repeat(30));
    assert.equal(await reg.execute("ana", { deviceId: "x", platform: "web", token: "c" }), false);
    assert.equal(parseDevice(null), null);
  });
  it("remove o aparelho no logout e valida o deviceId", async () => {
    const db = seededDb();
    await new RegisterDevice(db).execute("ana", { deviceId: "pixel-1", platform: "ios", token: "a".repeat(30) });
    await new RemoveDevice(db).execute("ana", "pixel-1");
    assert.deepEqual(db.devices.get("ana"), []);
    assert.ok(isValidDeviceId("pixel-1"));
    assert.ok(!isValidDeviceId("x"));
    assert.ok(!isValidDeviceId(null));
  });
});

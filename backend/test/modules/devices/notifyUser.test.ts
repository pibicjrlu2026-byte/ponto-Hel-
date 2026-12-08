import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NotifyUser } from "../../../src/modules/devices/notifyUser.js";
import { FakePush, seededDb } from "../../support/fakes.js";

describe("NotifyUser", () => {
  it("sem aparelho não envia nada", async () => {
    const push = new FakePush();
    assert.deepEqual(await new NotifyUser(seededDb(), push).execute("ninguem", { title: "t", body: "b", data: {} }), { sent: 0, failed: 0, invalidated: 0 });
    assert.equal(push.sent.length, 0);
  });
});

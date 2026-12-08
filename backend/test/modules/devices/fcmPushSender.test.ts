import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FcmPushSender } from "../../../src/modules/devices/infra/fcmPushSender.js";

describe("FcmPushSender", () => {
  it("marca como inválido só o token que o FCM diz não existir mais", async () => {
    let request: { tokens: string[]; android?: unknown } | undefined;
    const messaging = {
      sendEachForMulticast: async (message: { tokens: string[] }) => {
        request = message;
        return {
          successCount: 1,
          failureCount: 2,
          responses: [
            { success: true },
            { success: false, error: { code: "messaging/registration-token-not-registered" } },
            { success: false, error: { code: "messaging/internal-error" } },
          ],
        };
      },
    } as unknown as ConstructorParameters<typeof FcmPushSender>[0];
    const sender = new FcmPushSender(messaging);
    const results = await sender.send(["a", "b", "c"], { title: "t", body: "b", data: { alertId: "x" } });
    assert.deepEqual(results.map((r) => [r.ok, r.invalidToken]), [[true, false], [false, true], [false, false]]);
    assert.deepEqual(request?.tokens, ["a", "b", "c"]);
    assert.deepEqual(await sender.send([], { title: "t", body: "b", data: {} }), []);
  });
});

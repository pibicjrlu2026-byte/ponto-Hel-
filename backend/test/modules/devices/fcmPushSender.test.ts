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
  it("alerta do estabelecimento vai no canal só com vibração, sem som", async () => {
    let request: { android?: { notification?: Record<string, unknown> }; apns?: { payload?: { aps?: Record<string, unknown> } } } | undefined;
    const messaging = {
      sendEachForMulticast: async (message: typeof request) => {
        request = message;
        return { successCount: 1, failureCount: 0, responses: [{ success: true }] };
      },
    } as unknown as ConstructorParameters<typeof FcmPushSender>[0];
    const sender = new FcmPushSender(messaging);
    await sender.send(["a"], { title: "t", body: "b", data: {}, style: "vibracao" });
    assert.equal(request?.android?.notification?.channelId, "avisos-discretos");
    assert.equal(request?.android?.notification?.visibility, "private");
    assert.equal(request?.android?.notification?.sound, undefined);
    assert.equal(request?.apns?.payload?.aps?.sound, undefined);
    await sender.send(["a"], { title: "t", body: "b", data: {} });
    assert.equal(request?.android?.notification?.channelId, "avisos");
    assert.equal(request?.android?.notification?.visibility, "private");
    assert.equal(request?.android?.notification?.sound, "default");
  });
});

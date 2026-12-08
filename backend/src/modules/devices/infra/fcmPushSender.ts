import type { Messaging } from "firebase-admin/messaging";
import type { PushMessage, PushResult, PushSender } from "../ports.js";

/** Canal criado pelo app Android para os pedidos de ajuda. */
const ANDROID_CHANNEL_ID = "alertas";

/** Erros do FCM que significam "este token não existe mais" (equivalente ao DeviceNotRegistered). */
const INVALID_TOKEN_CODES = new Set(["messaging/registration-token-not-registered", "messaging/invalid-registration-token"]);

export class FcmPushSender implements PushSender {
  constructor(private readonly messaging: Pick<Messaging, "sendEachForMulticast">) {}

  async send(tokens: string[], message: PushMessage): Promise<PushResult[]> {
    if (tokens.length === 0) return [];
    const res = await this.messaging.sendEachForMulticast({
      tokens,
      notification: { title: message.title, body: message.body },
      data: message.data,
      android: { priority: "high", notification: { channelId: ANDROID_CHANNEL_ID, sound: "default" } },
      apns: { payload: { aps: { sound: "default" } } },
    });
    return res.responses.map((r, i) => ({
      token: tokens[i]!,
      ok: r.success,
      invalidToken: !r.success && INVALID_TOKEN_CODES.has(r.error?.code ?? ""),
    }));
  }
}

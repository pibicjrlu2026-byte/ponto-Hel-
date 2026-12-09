import type { Messaging } from "firebase-admin/messaging";
import type { AndroidConfig, ApnsConfig } from "firebase-admin/messaging";
import type { PushMessage, PushResult, PushSender, PushStyle } from "../ports.js";

/**
 * Canais criados pelo app Android (features/notifications/data/push.ts), com
 * nomes neutros e conteúdo escondido na tela bloqueada (issue #142). O Android
 * não deixa mudar som nem visibilidade de um canal já criado, por isso os IDs
 * novos no lugar de "alertas" e "alertas-ponto".
 */
export const ANDROID_CHANNELS: Record<PushStyle, string> = { som: "avisos", vibracao: "avisos-discretos" };

/** "private": na tela bloqueada aparece só que chegou algo, sem título nem texto. */
const ANDROID: Record<PushStyle, AndroidConfig> = {
  som: { priority: "high", notification: { channelId: ANDROID_CHANNELS.som, sound: "default", visibility: "private" } },
  vibracao: { priority: "high", notification: { channelId: ANDROID_CHANNELS.vibracao, defaultVibrateTimings: true, visibility: "private" } },
};

/** No iPhone, sem o campo sound a notificação chega em silêncio. */
const APNS: Record<PushStyle, ApnsConfig> = {
  som: { payload: { aps: { sound: "default" } } },
  vibracao: { payload: { aps: {} } },
};

/** Erros do FCM que significam "este token não existe mais" (equivalente ao DeviceNotRegistered). */
const INVALID_TOKEN_CODES = new Set(["messaging/registration-token-not-registered", "messaging/invalid-registration-token"]);

export class FcmPushSender implements PushSender {
  constructor(private readonly messaging: Pick<Messaging, "sendEachForMulticast">) {}

  async send(tokens: string[], message: PushMessage): Promise<PushResult[]> {
    if (tokens.length === 0) return [];
    const style = message.style ?? "som";
    const res = await this.messaging.sendEachForMulticast({
      tokens,
      notification: { title: message.title, body: message.body },
      data: message.data,
      android: ANDROID[style],
      apns: APNS[style],
    });
    return res.responses.map((r, i) => ({
      token: tokens[i]!,
      ok: r.success,
      invalidToken: !r.success && INVALID_TOKEN_CODES.has(r.error?.code ?? ""),
    }));
  }
}

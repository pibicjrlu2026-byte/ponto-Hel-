import type { DeviceRepository, PushMessage, PushSender } from "./ports.js";

export type DeliverySummary = { sent: number; failed: number; invalidated: number };

export interface UserNotifier {
  execute(uid: string, message: PushMessage): Promise<DeliverySummary>;
}

/**
 * Envia um push para todos os aparelhos da pessoa. Tokens que o FCM diz não
 * existirem mais (app desinstalado) são apagados.
 */
export class NotifyUser implements UserNotifier {
  constructor(
    private readonly devices: DeviceRepository,
    private readonly push: PushSender,
  ) {}

  async execute(uid: string, message: PushMessage): Promise<DeliverySummary> {
    const devices = await this.devices.list(uid);
    if (devices.length === 0) return { sent: 0, failed: 0, invalidated: 0 };
    const results = await this.push.send(devices.map((d) => d.token), message);
    const invalid = results.filter((r) => r.invalidToken);
    await Promise.all(invalid.map((r) => this.devices.removeToken(uid, r.token)));
    const sent = results.filter((r) => r.ok).length;
    return { sent, failed: results.length - sent, invalidated: invalid.length };
  }
}

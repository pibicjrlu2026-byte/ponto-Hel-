import type { Device, DevicesStore } from "../domain/ports.js";

export function parseDevice(raw: unknown): Device | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const deviceId = typeof r.deviceId === "string" && /^[A-Za-z0-9_.:-]{4,128}$/.test(r.deviceId) ? r.deviceId : null;
  const platform = r.platform === "android" || r.platform === "ios" ? r.platform : null;
  const token = typeof r.token === "string" && r.token.length >= 20 && r.token.length <= 4096 ? r.token : null;
  return deviceId && platform && token ? { deviceId, platform, token } : null;
}

/** Guarda o token por aparelho: ele muda ao reinstalar ou atualizar o app. */
export class RegisterDevice {
  constructor(private readonly devices: DevicesStore) {}

  async execute(uid: string, raw: unknown): Promise<boolean> {
    const device = parseDevice(raw);
    if (!device) return false;
    await this.devices.upsert(uid, device);
    return true;
  }
}

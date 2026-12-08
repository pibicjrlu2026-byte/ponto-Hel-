import { parseDevice } from "./device.js";
import type { DeviceRepository } from "./ports.js";

/** Guarda o token por aparelho: ele muda ao reinstalar ou atualizar o app. */
export class RegisterDevice {
  constructor(private readonly devices: DeviceRepository) {}

  /** false quando os dados do aparelho são inválidos. */
  async execute(uid: string, raw: unknown): Promise<boolean> {
    const device = parseDevice(raw);
    if (!device) return false;
    await this.devices.upsert(uid, device);
    return true;
  }
}

import type { DeviceRepository } from "./ports.js";

/** Esquece o aparelho no logout, para ele não receber mais alertas. */
export class RemoveDevice {
  constructor(private readonly devices: DeviceRepository) {}

  async execute(uid: string, deviceId: string): Promise<void> {
    await this.devices.remove(uid, deviceId);
  }
}

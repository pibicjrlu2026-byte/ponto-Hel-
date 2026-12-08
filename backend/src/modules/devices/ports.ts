import type { Device } from "./device.js";

/** Aparelhos de cada pessoa (users/{uid}/devices/{deviceId}). */
export interface DeviceRepository {
  upsert(uid: string, device: Device): Promise<void>;
  remove(uid: string, deviceId: string): Promise<void>;
  list(uid: string): Promise<Device[]>;
  removeToken(uid: string, token: string): Promise<void>;
}

export type PushMessage = { title: string; body: string; data: Record<string, string> };
export type PushResult = { token: string; ok: boolean; invalidToken: boolean };

export interface PushSender {
  send(tokens: string[], message: PushMessage): Promise<PushResult[]>;
}

import type { Device } from "./device.js";

/** Aparelhos de cada pessoa (users/{uid}/devices/{deviceId}). */
export interface DeviceRepository {
  upsert(uid: string, device: Device): Promise<void>;
  remove(uid: string, deviceId: string): Promise<void>;
  list(uid: string): Promise<Device[]>;
  removeToken(uid: string, token: string): Promise<void>;
}

/**
 * "som": canal padrão dos alertas. "vibracao": só vibra, sem som (alerta do
 * estabelecimento: um som alto pode chamar a atenção de quem segue a vítima).
 */
export type PushStyle = "som" | "vibracao";
export type PushMessage = { title: string; body: string; data: Record<string, string>; style?: PushStyle };
export type PushResult = { token: string; ok: boolean; invalidToken: boolean };

export interface PushSender {
  send(tokens: string[], message: PushMessage): Promise<PushResult[]>;
}

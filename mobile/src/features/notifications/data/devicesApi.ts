import { apiRequest } from "@/shared/api/client";

export type DeviceRegistration = { deviceId: string; platform: "android" | "ios"; token: string };

export const registerDevice = (device: DeviceRegistration) => apiRequest<{ ok: true }>("/api/devices", { method: "POST", auth: true, body: device });

export const unregisterDevice = (deviceId: string) =>
  apiRequest<{ ok: true }>(`/api/devices?deviceId=${encodeURIComponent(deviceId)}`, { method: "DELETE", auth: true });

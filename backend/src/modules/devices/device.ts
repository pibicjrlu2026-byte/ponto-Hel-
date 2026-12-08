export type Platform = "android" | "ios";
export type Device = { deviceId: string; platform: Platform; token: string };

const DEVICE_ID_PATTERN = /^[A-Za-z0-9_.:-]{4,128}$/;
const MIN_TOKEN_LENGTH = 20;
const MAX_TOKEN_LENGTH = 4096;

export const isValidDeviceId = (value: unknown): value is string => typeof value === "string" && DEVICE_ID_PATTERN.test(value);

const isPlatform = (value: unknown): value is Platform => value === "android" || value === "ios";

const isPushToken = (value: unknown): value is string =>
  typeof value === "string" && value.length >= MIN_TOKEN_LENGTH && value.length <= MAX_TOKEN_LENGTH;

export function parseDevice(raw: unknown): Device | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { deviceId, platform, token } = raw as Record<string, unknown>;
  return isValidDeviceId(deviceId) && isPlatform(platform) && isPushToken(token) ? { deviceId, platform, token } : null;
}

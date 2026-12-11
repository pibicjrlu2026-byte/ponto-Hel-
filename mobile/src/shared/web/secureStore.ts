/**
 * expo-secure-store no web app (alias no metro.config.js). O navegador não tem
 * Keystore: os valores ficam no localStorage desta origem, com prefixo. Quem usa
 * o web app num celular compartilhado deve sair da conta e limpar o histórico.
 */
const PREFIX = "ph:";
export const AFTER_FIRST_UNLOCK = 0;
export const AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY = 1;
export const ALWAYS = 2;
export const WHEN_PASSCODE_SET_THIS_DEVICE_ONLY = 3;
export const ALWAYS_THIS_DEVICE_ONLY = 4;
export const WHEN_UNLOCKED = 5;
export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = 6;

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export async function isAvailableAsync(): Promise<boolean> {
  return storage() !== null;
}

export async function getItemAsync(key: string): Promise<string | null> {
  return storage()?.getItem(PREFIX + key) ?? null;
}

export async function setItemAsync(key: string, value: string): Promise<void> {
  const s = storage();
  if (!s) throw new Error("Armazenamento indisponível neste navegador");
  s.setItem(PREFIX + key, value);
}

export async function deleteItemAsync(key: string): Promise<void> {
  storage()?.removeItem(PREFIX + key);
}

export function getItem(key: string): string | null {
  return storage()?.getItem(PREFIX + key) ?? null;
}

export function setItem(key: string, value: string): void {
  storage()?.setItem(PREFIX + key, value);
}

export function canUseBiometricAuthentication(): boolean {
  return false;
}

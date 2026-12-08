import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { derivePinHash, lockoutMs, safeEqual } from "@/domain/pin";

const K = { salt: "disguise.salt", hash: "disguise.hash", failures: "disguise.failures", lockedUntil: "disguise.lockedUntil" };

const sha256: (data: string) => Promise<string> = (data) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, data);

/** O disfarce só existe se houver PIN salvo no armazenamento seguro (sobrevive a reinícios). */
export async function isDisguiseConfigured(): Promise<boolean> {
  return (await SecureStore.getItemAsync(K.hash)) !== null;
}

export async function setDisguisePin(pin: string): Promise<void> {
  const salt = Crypto.randomUUID();
  const hash = await derivePinHash(pin, salt, sha256);
  await SecureStore.setItemAsync(K.salt, salt);
  await SecureStore.setItemAsync(K.hash, hash);
  await SecureStore.deleteItemAsync(K.failures);
  await SecureStore.deleteItemAsync(K.lockedUntil);
}

export type PinCheck = { ok: true } | { ok: false; waitMs: number };

/** Confere o PIN. Não existe código mestre: sem o PIN, o app não abre (issue #11). */
export async function checkDisguisePin(pin: string): Promise<PinCheck> {
  const lockedUntil = Number((await SecureStore.getItemAsync(K.lockedUntil)) ?? 0);
  const now = Date.now();
  if (lockedUntil > now) return { ok: false, waitMs: lockedUntil - now };

  const [salt, hash] = await Promise.all([SecureStore.getItemAsync(K.salt), SecureStore.getItemAsync(K.hash)]);
  if (!salt || !hash) return { ok: false, waitMs: 0 };

  if (safeEqual(await derivePinHash(pin, salt, sha256), hash)) {
    await SecureStore.deleteItemAsync(K.failures);
    await SecureStore.deleteItemAsync(K.lockedUntil);
    return { ok: true };
  }
  const failures = Number((await SecureStore.getItemAsync(K.failures)) ?? 0) + 1;
  await SecureStore.setItemAsync(K.failures, String(failures));
  const wait = lockoutMs(failures);
  if (wait > 0) await SecureStore.setItemAsync(K.lockedUntil, String(now + wait));
  return { ok: false, waitMs: wait };
}

/** Trocar o PIN exige o PIN atual (issue #13). */
export async function changeDisguisePin(currentPin: string, newPin: string): Promise<PinCheck> {
  const check = await checkDisguisePin(currentPin);
  if (check.ok) await setDisguisePin(newPin);
  return check;
}

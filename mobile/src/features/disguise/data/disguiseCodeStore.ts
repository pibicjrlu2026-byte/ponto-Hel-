import * as SecureStore from "expo-secure-store";
import { randomId, sha256Hex } from "@/shared/crypto";
import { derivePinHash, lockoutMs, safeEqual } from "../domain/pin";

export type CodeCheck = { ok: true } | { ok: false; waitMs: number };

export interface DisguiseCodeStore {
  isConfigured(): Promise<boolean>;
  save(code: string): Promise<void>;
  /** Confere o código e aplica a espera crescente depois de erros seguidos. */
  check(code: string): Promise<CodeCheck>;
}

const KEYS = { salt: "disguise.salt", hash: "disguise.hash", failures: "disguise.failures", lockedUntil: "disguise.lockedUntil" };

async function readNumber(key: string): Promise<number> {
  return Number((await SecureStore.getItemAsync(key)) ?? 0);
}

async function clearFailures(): Promise<void> {
  await SecureStore.deleteItemAsync(KEYS.failures);
  await SecureStore.deleteItemAsync(KEYS.lockedUntil);
}

async function registerFailure(now: number): Promise<number> {
  const failures = (await readNumber(KEYS.failures)) + 1;
  await SecureStore.setItemAsync(KEYS.failures, String(failures));
  const wait = lockoutMs(failures);
  if (wait > 0) await SecureStore.setItemAsync(KEYS.lockedUntil, String(now + wait));
  return wait;
}

/**
 * Código guardado só como hash com sal no armazenamento seguro, que sobrevive
 * a reinícios (issue #9). Não existe código mestre: sem ele, o app não abre (issue #11).
 */
export const secureDisguiseCodeStore: DisguiseCodeStore = {
  async isConfigured() {
    return (await SecureStore.getItemAsync(KEYS.hash)) !== null;
  },

  async save(code) {
    const salt = randomId();
    const hash = await derivePinHash(code, salt, sha256Hex);
    await SecureStore.setItemAsync(KEYS.salt, salt);
    await SecureStore.setItemAsync(KEYS.hash, hash);
    await clearFailures();
  },

  async check(code) {
    const now = Date.now();
    const lockedUntil = await readNumber(KEYS.lockedUntil);
    if (lockedUntil > now) return { ok: false, waitMs: lockedUntil - now };

    const [salt, hash] = await Promise.all([SecureStore.getItemAsync(KEYS.salt), SecureStore.getItemAsync(KEYS.hash)]);
    if (!salt || !hash) return { ok: false, waitMs: 0 };

    if (safeEqual(await derivePinHash(code, salt, sha256Hex), hash)) {
      await clearFailures();
      return { ok: true };
    }
    return { ok: false, waitMs: await registerFailure(now) };
  },
};

/** Falha ao ler o armazenamento conta como código errado, sem revelar nada na tela. */
export const safeCheck = (store: DisguiseCodeStore, code: string): Promise<CodeCheck> =>
  store.check(code).catch(() => ({ ok: false as const, waitMs: 0 }));

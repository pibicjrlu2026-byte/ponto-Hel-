import { countsAsAttempt, derivePinHash, failuresAfter, lockoutMs, PIN_ITERATIONS, remainingWait, safeEqual, type Digest } from "../domain/pin";

export type CodeCheck = { ok: true } | { ok: false; waitMs: number };

export interface DisguiseCodeStore {
  isConfigured(): Promise<boolean>;
  /** Salva o código principal. Recusa (SameCodeError) se for igual ao de coação. */
  save(code: string): Promise<void>;
  /** Confere o código e aplica a espera depois de erros seguidos. */
  check(code: string): Promise<CodeCheck>;
  hasDuress(): Promise<boolean>;
  /** Salva o código de coação (issue #141). Recusa (SameCodeError) se for igual ao principal. */
  saveDuress(code: string): Promise<void>;
  clearDuress(): Promise<void>;
  /** Esqueceu o código: apaga tudo para criar outro depois de entrar na conta (issue #144). */
  reset(): Promise<void>;
}

/** O código novo é igual ao outro (principal × coação). */
export class SameCodeError extends Error {
  constructor() {
    super("same_code");
    this.name = "SameCodeError";
  }
}

/** Armazenamento chave-valor (no app, o SecureStore). */
export interface KeyValue {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

type Deps = { digest: Digest; newSalt: () => string; now?: () => number; iterations?: number };

type Slot = { salt: string; hash: string; length: string };
const MAIN: Slot = { salt: "disguise.salt", hash: "disguise.hash", length: "disguise.length" };
const DURESS: Slot = { salt: "disguise.duress.salt", hash: "disguise.duress.hash", length: "disguise.duress.length" };
const FAILURES = { count: "disguise.failures", lockedUntil: "disguise.lockedUntil", lastAt: "disguise.lastFailureAt" };
const ALL_KEYS = [...Object.values(MAIN), ...Object.values(DURESS), ...Object.values(FAILURES)];

/**
 * Códigos guardados só como hash com sal, que sobrevivem a reinícios (issue #9).
 * Não existe código mestre: sem ele, o app não abre (issue #11). O tamanho do
 * código fica salvo para separar contas comuns de tentativas (issue #143).
 */
export function createDisguiseCodeStore(kv: KeyValue, { digest, newSalt, now = Date.now, iterations = PIN_ITERATIONS }: Deps): DisguiseCodeStore {
  const readNumber = async (key: string) => Number((await kv.get(key)) ?? 0) || 0;
  const readLength = async (slot: Slot) => (await readNumber(slot.length)) || null;

  async function matches(slot: Slot, code: string): Promise<boolean> {
    const [salt, hash] = await Promise.all([kv.get(slot.salt), kv.get(slot.hash)]);
    if (!salt || !hash) return false;
    return safeEqual(await derivePinHash(code, salt, digest, iterations), hash);
  }

  async function write(slot: Slot, code: string) {
    const salt = newSalt();
    await kv.set(slot.salt, salt);
    await kv.set(slot.hash, await derivePinHash(code, salt, digest, iterations));
    await kv.set(slot.length, String(code.length));
  }

  async function clearFailures() {
    for (const key of Object.values(FAILURES)) await kv.remove(key);
  }

  async function registerFailure(at: number): Promise<number> {
    const failures = failuresAfter(await readNumber(FAILURES.count), await readNumber(FAILURES.lastAt), at);
    await kv.set(FAILURES.count, String(failures));
    await kv.set(FAILURES.lastAt, String(at));
    const wait = lockoutMs(failures);
    if (wait > 0) await kv.set(FAILURES.lockedUntil, String(at + wait));
    return wait;
  }

  return {
    async isConfigured() {
      return (await kv.get(MAIN.hash)) !== null;
    },

    async save(code) {
      if (await matches(DURESS, code)) throw new SameCodeError();
      await write(MAIN, code);
      await clearFailures();
    },

    async check(code) {
      const at = now();
      const wait = remainingWait(await readNumber(FAILURES.lockedUntil), at);
      if (wait > 0) return { ok: false, waitMs: wait };

      const length = await readLength(MAIN);
      if (countsAsAttempt(code.length, length) && (await matches(MAIN, code))) {
        await clearFailures();
        // Instalação antiga: aprende o tamanho no primeiro acerto.
        if (length === null) await kv.set(MAIN.length, String(code.length));
        return { ok: true };
      }
      // Coação: a calculadora segue comum, sem contar erro nem travar.
      if (code.length === (await readLength(DURESS)) && (await matches(DURESS, code))) return { ok: false, waitMs: 0 };
      if (!countsAsAttempt(code.length, length) || !(await kv.get(MAIN.hash))) return { ok: false, waitMs: 0 };
      return { ok: false, waitMs: await registerFailure(at) };
    },

    async hasDuress() {
      return (await kv.get(DURESS.hash)) !== null;
    },

    async saveDuress(code) {
      if (await matches(MAIN, code)) throw new SameCodeError();
      await write(DURESS, code);
    },

    async clearDuress() {
      for (const key of Object.values(DURESS)) await kv.remove(key);
    },

    async reset() {
      for (const key of ALL_KEYS) await kv.remove(key);
    },
  };
}

/** Falha ao ler o armazenamento conta como código errado, sem revelar nada na tela. */
export const safeCheck = (store: DisguiseCodeStore, code: string): Promise<CodeCheck> =>
  store.check(code).catch(() => ({ ok: false as const, waitMs: 0 }));

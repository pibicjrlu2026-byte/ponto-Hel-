import type { DisguiseCodeStore } from "../domain/codeStore";

/** Armazenamento falso: `code` abre, `duress` é o de coação (nunca abre). */
export function fakeCodeStore({ code = "4821", duress = null as string | null, configured = true } = {}): jest.Mocked<DisguiseCodeStore> {
  return {
    isConfigured: jest.fn(async () => configured),
    save: jest.fn(async (_code: string) => undefined),
    check: jest.fn(async (typed: string) => (typed === code ? { ok: true as const } : { ok: false as const, waitMs: 0 })),
    hasDuress: jest.fn(async () => duress !== null),
    saveDuress: jest.fn(async (_code: string) => undefined),
    clearDuress: jest.fn(async () => undefined),
    reset: jest.fn(async () => undefined),
  };
}

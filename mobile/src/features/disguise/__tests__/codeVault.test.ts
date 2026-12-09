import { createHash } from "node:crypto";
import { createDisguiseCodeStore, safeCheck, SameCodeError, type KeyValue } from "../data/codeVault";
import { MAX_LOCKOUT_MS } from "../domain/pin";

const sha256 = async (s: string) => createHash("sha256").update(s).digest("hex");

function setup() {
  const data = new Map<string, string>();
  const kv: KeyValue = {
    get: async (k) => data.get(k) ?? null,
    set: async (k, v) => void data.set(k, v),
    remove: async (k) => void data.delete(k),
  };
  let clock = 1_000_000;
  let salt = 0;
  const store = createDisguiseCodeStore(kv, { digest: sha256, newSalt: () => `sal-${++salt}`, now: () => clock, iterations: 3 });
  return { data, store, advance: (ms: number) => (clock += ms) };
}

const failTimes = async (store: ReturnType<typeof setup>["store"], code: string, n: number) => {
  let last = { ok: false, waitMs: 0 } as Awaited<ReturnType<typeof store.check>>;
  for (let i = 0; i < n; i++) last = await store.check(code);
  return last;
};

describe("cofre dos códigos do disfarce", () => {
  it("salva só hash, abre com o código certo e guarda o tamanho", async () => {
    const { data, store } = setup();
    expect(await store.isConfigured()).toBe(false);
    await store.save("4821");
    expect(await store.isConfigured()).toBe(true);
    expect([...data.values()].join()).not.toContain("4821");
    expect(data.get("disguise.length")).toBe("4");
    expect(await store.check("4821")).toEqual({ ok: true });
  });

  it("contas comuns de outro tamanho não contam como erro (issue #143)", async () => {
    const { store } = setup();
    await store.save("4821");
    expect(await failTimes(store, "12+34", 20)).toEqual({ ok: false, waitMs: 0 });
    expect(await store.check("4821")).toEqual({ ok: true });
  });

  it("erros do mesmo tamanho travam, com teto curto, e são esquecidos com o tempo", async () => {
    const { store, advance } = setup();
    await store.save("4821");
    expect(await failTimes(store, "1111", 4)).toEqual({ ok: false, waitMs: 0 });
    expect(await store.check("1112")).toEqual({ ok: false, waitMs: 30_000 });
    // Travado: nem o código certo abre até passar a espera.
    expect((await store.check("4821")).ok).toBe(false);
    advance(30_001);
    expect(await failTimes(store, "1113", 30)).toMatchObject({ ok: false });
    for (let i = 0; i < 20; i++) {
      advance(MAX_LOCKOUT_MS + 1);
      const r = await store.check("1114");
      if (!r.ok) expect(r.waitMs).toBeLessThanOrEqual(MAX_LOCKOUT_MS);
    }
    advance(16 * 60_000);
    // Muito tempo depois, um erro novo recomeça a contagem.
    expect(await store.check("1115")).toEqual({ ok: false, waitMs: 0 });
    expect(await store.check("4821")).toEqual({ ok: true });
  });

  it("instalação antiga, sem tamanho salvo: tudo conta até o primeiro acerto, que aprende o tamanho", async () => {
    const { data, store } = setup();
    await store.save("4821");
    data.delete("disguise.length");
    expect(await store.check("4821")).toEqual({ ok: true });
    expect(data.get("disguise.length")).toBe("4");
  });

  it("código de coação: só a calculadora, sem erro nem trava (issue #141)", async () => {
    const { store } = setup();
    await store.save("4821");
    expect(await store.hasDuress()).toBe(false);
    await store.saveDuress("7395");
    expect(await store.hasDuress()).toBe(true);
    expect(await failTimes(store, "7395", 12)).toEqual({ ok: false, waitMs: 0 });
    expect(await store.check("4821")).toEqual({ ok: true });
    await store.clearDuress();
    expect(await store.hasDuress()).toBe(false);
  });

  it("os dois códigos precisam ser diferentes", async () => {
    const { store } = setup();
    await store.save("4821");
    await expect(store.saveDuress("4821")).rejects.toBeInstanceOf(SameCodeError);
    await store.saveDuress("7395");
    await expect(store.save("7395")).rejects.toBeInstanceOf(SameCodeError);
    await store.save("2580");
    expect(await store.check("2580")).toEqual({ ok: true });
  });

  it("recomeçar apaga tudo (issue #144)", async () => {
    const { data, store } = setup();
    await store.save("4821");
    await store.saveDuress("7395");
    await store.check("1111");
    await store.reset();
    expect(data.size).toBe(0);
    expect(await store.isConfigured()).toBe(false);
  });

  it("sem código salvo, nada abre e nada conta", async () => {
    const { data, store } = setup();
    expect(await store.check("4821")).toEqual({ ok: false, waitMs: 0 });
    expect(data.size).toBe(0);
  });

  it("falha do armazenamento conta como código errado, sem revelar nada", async () => {
    const broken = { check: () => Promise.reject(new Error("keystore")) } as unknown as Parameters<typeof safeCheck>[0];
    expect(await safeCheck(broken, "4821")).toEqual({ ok: false, waitMs: 0 });
  });
});

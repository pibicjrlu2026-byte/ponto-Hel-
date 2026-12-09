import { SameCodeError } from "../domain/codeStore";
import { createLockService } from "../domain/lockService";
import { createSensitiveAccess, SENSITIVE_WINDOW_MS } from "../domain/sensitiveAccess";
import { fakeCodeStore } from "./fixtures";

function setup(opts?: Parameters<typeof fakeCodeStore>[0]) {
  let now = 1_000;
  const access = createSensitiveAccess(() => now);
  const store = fakeCodeStore(opts);
  return { store, access, lock: createLockService(store, access), advance: (ms: number) => (now += ms) };
}

describe("LockService (issue #180)", () => {
  it("acertar o código na calculadora vale como confirmação recente por 2 min", async () => {
    const { lock, advance } = setup();
    expect(lock.needsConfirmation()).toBe(true);
    expect(await lock.unlock("4821")).toEqual({ ok: true });
    expect(lock.needsConfirmation()).toBe(false);
    advance(SENSITIVE_WINDOW_MS);
    expect(lock.needsConfirmation()).toBe(true);
  });

  it("código errado ou de coação não abre nem confirma", async () => {
    const { lock } = setup({ duress: "7395" });
    expect((await lock.unlock("1111")).ok).toBe(false);
    expect((await lock.unlock("7395")).ok).toBe(false);
    expect(lock.needsConfirmation()).toBe(true);
  });

  it("conta curta nem chega ao armazenamento (não é tentativa)", async () => {
    const { lock, store } = setup();
    expect(lock.isAttempt("7")).toBe(false);
    expect(lock.isAttempt("12")).toBe(true);
    expect(await lock.unlock("7")).toEqual({ ok: false, waitMs: 0 });
    expect(store.check).not.toHaveBeenCalled();
  });

  it("repassa a espera depois de erros seguidos", async () => {
    const { lock, store } = setup();
    store.check.mockResolvedValueOnce({ ok: false, waitMs: 30_000 });
    expect(await lock.unlock("1111")).toEqual({ ok: false, waitMs: 30_000 });
  });

  it("falha ao ler o armazenamento conta como código errado", async () => {
    const { lock, store } = setup();
    store.check.mockRejectedValueOnce(new Error("keystore"));
    store.isConfigured.mockRejectedValue(new Error("keystore"));
    expect(await lock.unlock("4821")).toEqual({ ok: false, waitMs: 0 });
    expect(await lock.isConfigured(true)).toBe(true);
    expect(await lock.isConfigured(false)).toBe(false);
  });

  it("salvar o código principal não destranca; coação vai para o outro lugar", async () => {
    const { lock, store } = setup();
    await lock.save("2580", "main");
    expect(store.save).toHaveBeenCalledWith("2580");
    expect(lock.needsConfirmation()).toBe(true);
    await lock.save("7395", "duress");
    expect(store.saveDuress).toHaveBeenCalledWith("7395");
    store.save.mockRejectedValueOnce(new SameCodeError());
    await expect(lock.save("7395", "main")).rejects.toBeInstanceOf(SameCodeError);
  });

  it("trancar e recomeçar zeram a confirmação", async () => {
    const { lock, store } = setup();
    await lock.unlock("4821");
    lock.lock();
    expect(lock.needsConfirmation()).toBe(true);
    await lock.unlock("4821");
    await lock.reset();
    expect(store.reset).toHaveBeenCalled();
    expect(lock.needsConfirmation()).toBe(true);
  });
});

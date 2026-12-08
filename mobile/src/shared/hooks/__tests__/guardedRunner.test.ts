import { createGuardedRunner } from "../guardedRunner";

describe("createGuardedRunner", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("executa uma vez só com três toques seguidos", async () => {
    const fn = jest.fn(() => Promise.resolve("ok"));
    const run = createGuardedRunner(fn, 400);
    const results = await Promise.all([run(), run(), run()]);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(results).toEqual(["ok", undefined, undefined]);
  });

  it("libera de novo depois do cooldown", async () => {
    const fn = jest.fn(() => Promise.resolve());
    const run = createGuardedRunner(fn, 400);
    await run();
    await run();
    expect(fn).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(400);
    await run();
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("libera mesmo quando a ação falha", async () => {
    const fn = jest.fn(() => Promise.reject(new Error("falhou")));
    const run = createGuardedRunner(fn, 100);
    await expect(run()).rejects.toThrow("falhou");
    jest.advanceTimersByTime(100);
    await expect(run()).rejects.toThrow("falhou");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("avisa quando começa e termina", async () => {
    const changes: boolean[] = [];
    const run = createGuardedRunner(() => Promise.resolve(), 50, (r) => changes.push(r));
    await run();
    jest.advanceTimersByTime(50);
    expect(changes).toEqual([true, false]);
  });
});

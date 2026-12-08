import { createActiveHelpStore, isHelpActive } from "../domain/activeHelp";

describe("pedido de ajuda em andamento", () => {
  it("avisa quem observa e some depois dos 30 min do trajeto", () => {
    const store = createActiveHelpStore();
    const listener = jest.fn();
    const stop = store.subscribe(listener);
    store.set({ pointId: "loja", pointName: "Padaria", startedAt: 0 });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(isHelpActive(store.get(), 29 * 60_000)).toBe(true);
    expect(isHelpActive(store.get(), 30 * 60_000)).toBe(false);
    stop();
    store.set(null);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(isHelpActive(store.get(), 0)).toBe(false);
  });
});

import { activeHelpFrom, activeHelpFromHistory, createActiveHelpStore, finishedFrom, isHelpActive } from "../domain/activeHelp";

describe("pedido de ajuda em andamento", () => {
  it("avisa quem observa e some depois dos 30 min do trajeto", () => {
    const store = createActiveHelpStore();
    const listener = jest.fn();
    const stop = store.subscribe(listener);
    store.set({ key: "pedido-1", pointId: "loja", pointName: "Padaria", startedAt: 0 });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(isHelpActive(store.get(), 29 * 60_000)).toBe(true);
    expect(isHelpActive(store.get(), 30 * 60_000)).toBe(false);
    stop();
    store.set(null);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(isHelpActive(store.get(), 0)).toBe(false);
  });
  it("guarda a chave do pedido, também quando só os contatos foram avisados", () => {
    const padaria = { id: "loja", name: "Padaria" };
    expect(activeHelpFrom({ key: "k1", sent: 2, pointId: "loja" }, padaria, 5)).toEqual({ key: "k1", pointId: "loja", pointName: "Padaria", startedAt: 5 });
    expect(activeHelpFrom({ key: "k2", sent: 1, pointId: null }, padaria, 5)).toEqual({ key: "k2", pointId: null, pointName: null, startedAt: 5 });
    expect(activeHelpFrom({ key: "k3", sent: 1, pointId: "outro" }, padaria, 5)?.pointName).toBeNull();
    expect(activeHelpFrom({ key: "k4", sent: 0, pointId: null }, padaria, 5)).toBeNull();
  });

  it("reabrir o app traz de volta o pedido que ainda vale, e só ele", () => {
    const sent = { createdAtMs: 1000, state: "open" as const, cancelledBySender: false, contacts: 1, point: null };
    const now = 5000;
    expect(activeHelpFromHistory([{ ...sent, key: "velho" }, { ...sent, key: "novo", createdAtMs: 2000 }], now)).toMatchObject({ key: "novo", startedAt: 2000 });
    expect(activeHelpFromHistory([{ ...sent, key: "fim", state: "closed" }], now)).toBeNull();
    expect(activeHelpFromHistory([{ ...sent, key: "k" }], 1000 + 31 * 60_000)).toBeNull();
  });
  it("só pergunta como foi se o ponto chegou a responder", () => {
    const help = { key: "k", pointId: "loja", pointName: "Padaria" };
    expect(finishedFrom(help)?.attended).toBeUndefined();
    expect(finishedFrom({ ...help, acknowledged: true })?.attended).toBe(true);
  });
});

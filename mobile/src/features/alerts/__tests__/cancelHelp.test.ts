import { createCancelHelp, type CancelHelpDeps } from "../useCases/cancelHelp";

function setup(overrides: Partial<CancelHelpDeps> = {}) {
  const order: string[] = [];
  const deps: CancelHelpDeps = {
    stopTracking: jest.fn(async () => void order.push("parar")),
    cancelViaApi: jest.fn(async () => {
      order.push("api");
      return { closed: 2 };
    }),
    listContactUids: jest.fn(async () => ["bia"]),
    cancelDirect: jest.fn(async (ids: string[]) => ({ sent: ids.length, failed: 0 })),
    ...overrides,
  };
  return { deps, order, cancel: createCancelHelp(deps) };
}

const help = { key: "pedido-1", pointId: "loja" };

describe("cancelar o alerta (issue #146)", () => {
  it("para a localização antes de encerrar pela API", async () => {
    const { deps, order, cancel } = setup();
    await expect(cancel("ana", help)).resolves.toEqual({ stopped: true, closed: true, reasonAsked: false });
    expect(order).toEqual(["parar", "api"]);
    expect(deps.cancelViaApi).toHaveBeenCalledWith("pedido-1", false);
    expect(deps.cancelDirect).not.toHaveBeenCalled();
  });
  it("sem API, encerra direto no Firestore os alertas do pedido", async () => {
    const { deps, cancel } = setup({ cancelViaApi: jest.fn(async () => Promise.reject(new Error("rede"))) });
    await expect(cancel("ana", help)).resolves.toEqual({ stopped: true, closed: true, reasonAsked: false });
    expect(deps.cancelDirect).toHaveBeenCalledWith(["pedido-1_loja", "pedido-1_bia"]);
  });
  it("sem internet nenhuma: a localização para mesmo assim", async () => {
    const { deps, cancel } = setup({
      cancelViaApi: jest.fn(async () => Promise.reject(new Error("rede"))),
      listContactUids: jest.fn(async () => Promise.reject(new Error("rede"))),
      cancelDirect: jest.fn(async () => Promise.reject(new Error("rede"))),
    });
    await expect(cancel("ana", { key: "pedido-2", pointId: null })).resolves.toEqual({ stopped: true, closed: false, reasonAsked: false });
    expect(deps.stopTracking).toHaveBeenCalled();
  });
});

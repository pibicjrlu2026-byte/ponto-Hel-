import { createRequestHelp, type RequestHelpDeps } from "../useCases/requestHelp";

class FakeApiError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

const coords = { latitude: -9.56, longitude: -35.78 };
const base = { uid: "ana", name: "Ana", coords, pointId: "loja" };

function setup(overrides: Partial<RequestHelpDeps> = {}) {
  const deps: RequestHelpDeps = {
    newKey: () => "pedido-uuid-0001",
    now: () => 1000,
    sendViaApi: jest.fn(),
    isNoRecipientsError: (e) => e instanceof FakeApiError && e.status === 404,
    listContactUids: jest.fn(async () => []),
    sendDirect: jest.fn(),
    startTracking: jest.fn(async () => undefined),
    ...overrides,
  };
  return { deps, requestHelp: createRequestHelp(deps) };
}

describe("requestHelp", () => {
  it("usa a API e começa a compartilhar o trajeto", async () => {
    const { deps, requestHelp } = setup({ sendViaApi: jest.fn(async () => ({ sent: 2, repeated: 0, nearestPointId: "loja" })) });
    await expect(requestHelp(base)).resolves.toEqual({ sent: 2, failed: 0, via: "servidor", pointId: "loja", key: "pedido-uuid-0001" });
    expect(deps.sendViaApi).toHaveBeenCalledWith(expect.objectContaining({ key: "pedido-uuid-0001", contacts: true, nearestPoint: true }));
    // O ponto que a confirmação mostrou é o que recebe, mesmo sendo só "o mais próximo".
    expect(deps.sendViaApi).toHaveBeenCalledWith(expect.objectContaining({ destinationPointId: "loja" }));
    expect(deps.startTracking).toHaveBeenCalled();
    expect(deps.sendDirect).not.toHaveBeenCalled();
  });
  it("no modo GPS pede o alerta para o ponto de destino", async () => {
    const { deps, requestHelp } = setup({ sendViaApi: jest.fn(async () => ({ sent: 1, repeated: 0, pointId: "farmacia", nearestPointId: "farmacia" })) });
    await expect(requestHelp({ ...base, pointId: "farmacia", role: "destination" })).resolves.toMatchObject({ pointId: "farmacia" });
    expect(deps.sendViaApi).toHaveBeenCalledWith(expect.objectContaining({ destinationPointId: "farmacia" }));
  });
  it("o ponto escolhido na lista vai como destino; sem ponto na tela, o servidor acha o mais próximo", async () => {
    const { deps, requestHelp } = setup({ sendViaApi: jest.fn(async () => ({ sent: 1, repeated: 0, pointId: "mercado", nearestPointId: "loja" })) });
    await expect(requestHelp({ ...base, pointId: "mercado", role: "chosen" })).resolves.toMatchObject({ pointId: "mercado" });
    expect(deps.sendViaApi).toHaveBeenLastCalledWith(expect.objectContaining({ destinationPointId: "mercado" }));
    await requestHelp({ ...base, pointId: null, role: "nearest" });
    expect(deps.sendViaApi).toHaveBeenLastCalledWith(expect.not.objectContaining({ destinationPointId: expect.anything() }));
  });
  it("cai para o Firestore se a API estiver fora", async () => {
    const { deps, requestHelp } = setup({
      sendViaApi: jest.fn(async () => Promise.reject(new FakeApiError(0))),
      listContactUids: jest.fn(async () => ["bia"]),
      sendDirect: jest.fn(async () => ({ sent: 2, failed: 0 })),
    });
    await expect(requestHelp(base)).resolves.toEqual({ sent: 2, failed: 0, via: "direto", pointId: "loja", key: "pedido-uuid-0001" });
    expect(deps.sendDirect).toHaveBeenCalledWith({
      key: "pedido-uuid-0001",
      fromUid: "ana",
      fromName: "Ana",
      coords,
      targets: [{ type: "company", uid: "loja" }, { type: "contact", uid: "bia" }],
    });
  });
  it("respeita o 404 do servidor (ninguém para avisar)", async () => {
    const { deps, requestHelp } = setup({ sendViaApi: jest.fn(async () => Promise.reject(new FakeApiError(404))) });
    await expect(requestHelp(base)).resolves.toEqual({ sent: 0, failed: 0, via: "servidor", pointId: null, key: "pedido-uuid-0001" });
    expect(deps.sendDirect).not.toHaveBeenCalled();
  });
  it("sem localização vai direto e sem destinatário não envia nada", async () => {
    const { deps, requestHelp } = setup();
    await expect(requestHelp({ ...base, coords: null, pointId: null })).resolves.toEqual({ sent: 0, failed: 0, via: "direto", pointId: null, key: "pedido-uuid-0001" });
    expect(deps.sendViaApi).not.toHaveBeenCalled();
  });
  it("reenvio usa a mesma chave e a hora real da posição (issue #75)", async () => {
    const { deps, requestHelp } = setup({ sendViaApi: jest.fn(async () => ({ sent: 0, repeated: 2, nearestPointId: "loja" })) });
    await expect(requestHelp({ ...base, key: "pedido-antigo-01", recordedAt: 500 })).resolves.toMatchObject({ sent: 2, key: "pedido-antigo-01" });
    expect(deps.sendViaApi).toHaveBeenCalledWith(expect.objectContaining({ key: "pedido-antigo-01", fix: expect.objectContaining({ recordedAt: 500 }) }));
  });
  it("sem a lista de contatos o erro sobe, para o pedido ficar na fila (issue #75)", async () => {
    const { deps, requestHelp } = setup({
      sendViaApi: jest.fn(async () => Promise.reject(new FakeApiError(0))),
      listContactUids: jest.fn(async () => Promise.reject(new Error("timeout"))),
    });
    await expect(requestHelp({ ...base, pointId: null })).rejects.toThrow("timeout");
    expect(deps.sendDirect).not.toHaveBeenCalled();
  });
});

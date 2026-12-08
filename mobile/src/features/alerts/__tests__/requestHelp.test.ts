import { createRequestHelp, type RequestHelpDeps } from "../useCases/requestHelp";

class FakeApiError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

const coords = { latitude: -9.56, longitude: -35.78 };
const base = { uid: "ana", name: "Ana", coords, nearestPointId: "loja" };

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
    await expect(requestHelp(base)).resolves.toEqual({ sent: 2, failed: 0, via: "servidor" });
    expect(deps.sendViaApi).toHaveBeenCalledWith(expect.objectContaining({ key: "pedido-uuid-0001", contacts: true, nearestPoint: true }));
    expect(deps.startTracking).toHaveBeenCalled();
    expect(deps.sendDirect).not.toHaveBeenCalled();
  });
  it("cai para o Firestore se a API estiver fora", async () => {
    const { deps, requestHelp } = setup({
      sendViaApi: jest.fn(async () => Promise.reject(new FakeApiError(0))),
      listContactUids: jest.fn(async () => ["bia"]),
      sendDirect: jest.fn(async () => ({ sent: 2, failed: 0 })),
    });
    await expect(requestHelp(base)).resolves.toEqual({ sent: 2, failed: 0, via: "direto" });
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
    await expect(requestHelp(base)).resolves.toEqual({ sent: 0, failed: 0, via: "servidor" });
    expect(deps.sendDirect).not.toHaveBeenCalled();
  });
  it("sem localização vai direto e sem destinatário não envia nada", async () => {
    const { deps, requestHelp } = setup();
    await expect(requestHelp({ ...base, coords: null, nearestPointId: null })).resolves.toEqual({ sent: 0, failed: 0, via: "direto" });
    expect(deps.sendViaApi).not.toHaveBeenCalled();
  });
});

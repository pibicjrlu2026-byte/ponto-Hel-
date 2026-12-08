import { api, ApiError } from "@/data/api";

jest.mock("@/data/firebase", () => ({
  getFirebase: () => ({ auth: { currentUser: { getIdToken: async () => "token-123" } } }),
}));

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});
const reply = (status: number, body: unknown) => jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });

describe("cliente da API", () => {
  it("converte os pontos para o formato do app", async () => {
    global.fetch = reply(200, { points: [{ id: "a", name: "Padaria", activity: null, address: null, hours: "7h", phone: "(82) 3333-0000", lat: -9.5, lng: -35.7 }] });
    await expect(api.points()).resolves.toEqual([{ id: "a", name: "Padaria", activity: null, address: null, hours: "7h", phone: "(82) 3333-0000", latitude: -9.5, longitude: -35.7 }]);
  });
  it("manda o token do Firebase nas rotas com login", async () => {
    const f = reply(201, { sent: 1, repeated: 0, nearestPointId: null });
    global.fetch = f;
    await api.alert({ key: "k1234567", fix: { lat: 0, lng: 0, accuracy: 5, recordedAt: 1 }, contacts: true, nearestPoint: true });
    expect(f.mock.calls[0][0]).toMatch(/\/api\/alerts$/);
    expect(f.mock.calls[0][1].headers.Authorization).toBe("Bearer token-123");
  });
  it("transforma erro HTTP e falta de rede em ApiError", async () => {
    global.fetch = reply(422, { title: "fix inválido" });
    await expect(api.locations([])).rejects.toMatchObject({ status: 422, message: "fix inválido" });
    global.fetch = jest.fn().mockRejectedValue(new TypeError("Network request failed"));
    await expect(api.registerDevice({ deviceId: "d1", platform: "android", token: "t" })).rejects.toBeInstanceOf(ApiError);
  });
  it("remove o aparelho no logout", async () => {
    const f = reply(200, { ok: true });
    global.fetch = f;
    await api.unregisterDevice("pixel 1");
    expect(f.mock.calls[0][0]).toMatch(/deviceId=pixel%201$/);
    expect(f.mock.calls[0][1].method).toBe("DELETE");
  });
});

import { ApiError, apiRequest } from "../client";

jest.mock("@/shared/firebase/client", () => ({
  getFirebase: () => ({ auth: { currentUser: { getIdToken: async () => "token-123" } } }),
}));

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});
const reply = (status: number, body: unknown) => jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });

describe("cliente da API", () => {
  it("manda o token do Firebase nas rotas com login e o corpo em JSON", async () => {
    const f = reply(201, { sent: 1 });
    global.fetch = f;
    await expect(apiRequest("/api/alerts", { method: "POST", auth: true, body: { key: "k" } })).resolves.toEqual({ sent: 1 });
    expect(f.mock.calls[0][0]).toMatch(/\/api\/alerts$/);
    expect(f.mock.calls[0][1].headers.Authorization).toBe("Bearer token-123");
    expect(f.mock.calls[0][1].body).toBe('{"key":"k"}');
  });
  it("transforma erro HTTP e falta de rede em ApiError", async () => {
    global.fetch = reply(422, { title: "fix inválido" });
    await expect(apiRequest("/api/locations", { method: "POST" })).rejects.toMatchObject({ status: 422, message: "fix inválido" });
    global.fetch = reply(500, null);
    await expect(apiRequest("/x")).rejects.toMatchObject({ status: 500, message: "HTTP 500" });
    global.fetch = jest.fn().mockRejectedValue(new TypeError("Network request failed"));
    await expect(apiRequest("/api/devices")).rejects.toBeInstanceOf(ApiError);
  });
  it("aceita resposta sem conteúdo e não manda corpo no GET", async () => {
    const f = jest.fn().mockResolvedValue({ ok: true, status: 204, json: async () => { throw new Error("sem corpo"); } });
    global.fetch = f;
    await expect(apiRequest("/api/devices", { method: "DELETE" })).resolves.toBeNull();
    expect(f.mock.calls[0][1].body).toBeUndefined();
    expect(f.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });
});

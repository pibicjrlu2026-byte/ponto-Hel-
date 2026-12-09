import { trackUsage } from "../trackUsage";

jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));

describe("contagem anônima de uso (issue #116)", () => {
  it("manda só o evento e o território, sem login", () => {
    const request = jest.fn(async () => null);
    trackUsage("mapa_aberto", request as never);
    expect(request).toHaveBeenCalledWith("/api/usage", { method: "POST", timeoutMs: 5000, body: { evento: "mapa_aberto", territorio: "maceio-parte-alta" } });
  });
  it("falha não estoura", async () => {
    const request = jest.fn(async () => {
      throw new Error("sem rede");
    });
    expect(() => trackUsage("rota_iniciada", request as never)).not.toThrow();
    await Promise.resolve();
  });
});

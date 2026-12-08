import { createRoutePlanner } from "../data/routePlanner";

jest.mock("@/shared/api/client", () => ({ apiRequest: jest.fn() }));

const me = { latitude: -9.55, longitude: -35.77 };
const ponto = { latitude: -9.556, longitude: -35.776 };

describe("Me leve até lá", () => {
  it("usa a rota pelas ruas e cai para a linha reta sem internet", async () => {
    const rota = { distanceM: 900, durationS: 700, path: [me, ponto], steps: [], approximate: false };
    const street = jest.fn().mockResolvedValueOnce(rota).mockRejectedValueOnce(new Error("offline"));
    const plan = createRoutePlanner(street);
    expect(await plan(me, ponto)).toBe(rota);
    expect((await plan(me, ponto)).approximate).toBe(true);
    await expect(plan({ latitude: 999, longitude: 0 }, ponto)).rejects.toThrow();
  });
});

describe("rota pela API", () => {
  it("converte a resposta e manda a posição no corpo", async () => {
    const { apiRequest } = jest.requireMock("@/shared/api/client") as { apiRequest: jest.Mock };
    const { fetchRouteFromApi } = jest.requireActual("../data/routeApi") as typeof import("../data/routeApi");
    apiRequest.mockResolvedValueOnce({
      distanceM: 100,
      durationS: 80,
      approximate: false,
      path: [[-9.55, -35.77], [-9.556, -35.776]],
      steps: [{ instruction: "Siga", distanceM: 100, lat: -9.55, lng: -35.77 }],
    });
    const route = await fetchRouteFromApi(me, ponto);
    expect(route.path).toEqual([me, ponto]);
    expect(route.steps[0]!.at).toEqual(me);
    expect(apiRequest.mock.calls[0][1].body).toEqual({ from: { lat: -9.55, lng: -35.77 }, to: { lat: -9.556, lng: -35.776 } });
  });
});

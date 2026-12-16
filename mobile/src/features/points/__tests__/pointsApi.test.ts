import { unregisterDevice } from "@/features/notifications/data/devicesApi";
import { fetchSafePoints } from "../data/safePointsSource";
import { createApiPointsSource, fetchPointsFromApi, pointsPath } from "../data/pointsApi";

jest.mock("@/shared/firebase/client", () => ({
  getFirebase: () => ({ auth: { currentUser: { getIdToken: async () => "token-123" } } }),
}));
const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});
const reply = (status: number, body: unknown) => jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });

describe("pontos pela API", () => {
  it("converte os pontos para o formato do app", async () => {
    global.fetch = reply(200, { points: [{ id: "a", name: "Padaria", activity: null, address: null, hours: "7h", phone: "(82) 3333-0000", lat: -9.5, lng: -35.7, training: { version: 1, completedAt: "2026-12-01T12:00:00.000Z", status: "em_dia" } }] });
    await expect(fetchPointsFromApi()).resolves.toEqual([
      { id: "a", name: "Padaria", activity: null, address: null, hours: "7h", schedule: null, phone: "(82) 3333-0000", latitude: -9.5, longitude: -35.7, training: { version: 1, completedAt: "2026-12-01T12:00:00.000Z", status: "em_dia" } },
    ]);
  });
  it("traz o horário estruturado quando vem no formato certo (issue #179)", async () => {
    const schedule = [{ days: [1, 2, 3, 4, 5], open: "08:00", close: "18:00" }];
    const base = { name: "Padaria", activity: null, address: null, hours: "Seg a Sex 8h às 18h", lat: -9.5, lng: -35.7 };
    global.fetch = reply(200, { points: [{ ...base, id: "a", schedule }, { ...base, id: "b", schedule: [{ days: [9] }] }] });
    const points = await fetchPointsFromApi();
    expect(points.map((p) => p.schedule)).toEqual([schedule, null]);
  });
  it("não consulta Firestore quando a API falha", async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError("offline"));
    await expect(fetchSafePoints()).rejects.toThrow("Sem conexão com o servidor");
  });
  it("sem localização pede a lista do território, sem posição na consulta", async () => {
    const f = reply(200, { points: [] });
    global.fetch = f;
    await fetchPointsFromApi();
    expect(f.mock.calls[0][0]).toMatch(/\/api\/points\?limite=200$/);
  });
  it("com localização envia a posição arredondada e o raio", () => {
    expect(pointsPath({ near: { latitude: -9.561234, longitude: -35.784567 } }, 10)).toBe("/api/points?limite=200&lat=-9.561&lng=-35.785&raio_km=10");
    expect(pointsPath({ near: null }, 10)).toBe("/api/points?limite=200");
  });
  it("amplia para o raio do território quando vêm poucos pontos", async () => {
    const one = { id: "a", name: "A", activity: null, address: null, hours: null, lat: -9.5, lng: -35.7 };
    const f = jest.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ points: [one] }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ points: [one, { ...one, id: "b" }] }) });
    global.fetch = f;
    const points = await createApiPointsSource(() => 25)({ near: { latitude: -9.56, longitude: -35.78 } });
    expect(points.map((p) => p.id)).toEqual(["a", "b"]);
    expect(f.mock.calls.map((c) => String(c[0]).match(/raio_km=(\d+)/)?.[1])).toEqual(["10", "25"]);
  });
  it("longe de todos os pontos, busca sem limite de distância", async () => {
    const far = { id: "a", name: "A", activity: null, address: null, hours: null, lat: -9.5, lng: -35.7 };
    const none = { ok: true, status: 200, json: async () => ({ points: [] }) };
    const f = jest.fn().mockResolvedValueOnce(none).mockResolvedValueOnce(none).mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ points: [far] }) });
    global.fetch = f;
    const points = await createApiPointsSource(() => 25)({ near: { latitude: -23.55, longitude: -46.63 } });
    expect(points.map((p) => p.id)).toEqual(["a"]);
    expect(String(f.mock.calls[2][0])).not.toMatch(/raio_km/);
  });
  it("a API recebe a posição arredondada para privacidade", async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError("offline"));
    const near = { latitude: -9.56, longitude: -35.78 };
    await expect(fetchSafePoints({ near })).rejects.toThrow("Sem conexão com o servidor");
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringMatching(/lat=-9.56/),
      expect.anything(),
    );
  });
  it("remove o aparelho no logout", async () => {
    const f = reply(200, { ok: true });
    global.fetch = f;
    await unregisterDevice("pixel 1");
    expect(f.mock.calls[0][0]).toMatch(/deviceId=pixel%201$/);
    expect(f.mock.calls[0][1].method).toBe("DELETE");
  });
});

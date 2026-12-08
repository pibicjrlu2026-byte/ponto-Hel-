import { unregisterDevice } from "@/features/notifications/data/devicesApi";
import { fetchSafePoints } from "../data/safePointsSource";
import { fetchPointsFromApi } from "../data/pointsApi";
import { fetchPointsFromFirestore } from "../data/firestorePoints";

jest.mock("@/shared/firebase/client", () => ({
  getFirebase: () => ({ auth: { currentUser: { getIdToken: async () => "token-123" } } }),
}));
jest.mock("../data/firestorePoints", () => ({ fetchPointsFromFirestore: jest.fn(async () => [{ id: "fs" }]) }));

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});
const reply = (status: number, body: unknown) => jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });

describe("pontos pela API", () => {
  it("converte os pontos para o formato do app", async () => {
    global.fetch = reply(200, { points: [{ id: "a", name: "Padaria", activity: null, address: null, hours: "7h", phone: "(82) 3333-0000", lat: -9.5, lng: -35.7, training: { version: 1, completedAt: "2026-12-01T12:00:00.000Z", status: "em_dia" } }] });
    await expect(fetchPointsFromApi()).resolves.toEqual([
      { id: "a", name: "Padaria", activity: null, address: null, hours: "7h", phone: "(82) 3333-0000", latitude: -9.5, longitude: -35.7, training: { version: 1, completedAt: "2026-12-01T12:00:00.000Z", status: "em_dia" } },
    ]);
  });
  it("cai para o Firestore quando a API falha", async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError("offline"));
    await expect(fetchSafePoints()).resolves.toEqual([{ id: "fs" }]);
    expect(fetchPointsFromFirestore).toHaveBeenCalled();
  });
  it("remove o aparelho no logout", async () => {
    const f = reply(200, { ok: true });
    global.fetch = f;
    await unregisterDevice("pixel 1");
    expect(f.mock.calls[0][0]).toMatch(/deviceId=pixel%201$/);
    expect(f.mock.calls[0][1].method).toBe("DELETE");
  });
});

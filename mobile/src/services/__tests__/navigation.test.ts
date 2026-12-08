import { Linking } from "react-native";
import { api } from "@/data/api";
import { externalMapUrls, openInMapsApp, planRoute, walkingDirectionsUrl } from "@/services/navigation";

jest.mock("@/data/api", () => ({ api: { route: jest.fn() } }));
jest.mock("react-native", () => ({ Platform: { OS: "android" }, Linking: { openURL: jest.fn() } }));

const me = { latitude: -9.55, longitude: -35.77 };
const ponto = { latitude: -9.556, longitude: -35.776 };

beforeEach(() => jest.clearAllMocks());

describe("Me leve até lá", () => {
  it("abre o app de mapas pelo geo: e, se falhar, pelo link universal", async () => {
    (Linking.openURL as jest.Mock).mockRejectedValueOnce(new Error("sem app")).mockResolvedValueOnce(true);
    expect(await openInMapsApp(ponto, "Loja X")).toBe(true);
    expect((Linking.openURL as jest.Mock).mock.calls.map((c) => c[0])).toEqual(externalMapUrls(ponto, "Loja X"));
    expect(externalMapUrls(ponto)[0]).toMatch(/^geo:-9.556,-35.776\?q=/);
    expect(walkingDirectionsUrl(ponto)).toContain("travelmode=walking");
  });
  it("não quebra quando nada abre nem com coordenada inválida", async () => {
    (Linking.openURL as jest.Mock).mockRejectedValue(new Error("nada"));
    expect(await openInMapsApp(ponto)).toBe(false);
    expect(await openInMapsApp({ latitude: NaN, longitude: 0 })).toBe(false);
  });
  it("usa a rota da API e cai para a linha reta sem internet", async () => {
    const rota = { distanceM: 900, durationS: 700, path: [me, ponto], steps: [], approximate: false };
    (api.route as jest.Mock).mockResolvedValueOnce(rota);
    expect(await planRoute(me, ponto)).toBe(rota);
    (api.route as jest.Mock).mockRejectedValueOnce(new Error("offline"));
    expect((await planRoute(me, ponto)).approximate).toBe(true);
    await expect(planRoute({ latitude: 999, longitude: 0 }, ponto)).rejects.toThrow();
  });
});

import { Linking } from "react-native";
import { externalMapUrls, openInMapsApp, walkingDirectionsUrl } from "../externalMaps";

jest.mock("react-native", () => ({ Platform: { OS: "android" }, Linking: { openURL: jest.fn() } }));

const ponto = { latitude: -9.556, longitude: -35.776 };

beforeEach(() => jest.clearAllMocks());

describe("abrir em outro app de mapas", () => {
  it("abre pelo geo: e, se falhar, pelo link universal", async () => {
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
});

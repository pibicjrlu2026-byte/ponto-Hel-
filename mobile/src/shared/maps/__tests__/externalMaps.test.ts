import { Alert, Linking } from "react-native";
import { externalMapUrls, MAPS_TRACE_WARNING, openInMapsApp, openInMapsAppAfterWarning, walkingDirectionsUrl } from "../externalMaps";

jest.mock("react-native", () => ({ Platform: { OS: "android" }, Linking: { openURL: jest.fn() }, Alert: { alert: jest.fn() } }));

const ponto = { latitude: -9.556, longitude: -35.776 };

/** Responde ao diálogo de confirmação tocando no botão com o texto `answer`. */
const answerWith = (answer: string) =>
  (Alert.alert as jest.Mock).mockImplementation((_t, _m, buttons: { text: string; onPress?: () => void }[]) => buttons.find((b) => b.text === answer)?.onPress?.());

beforeEach(() => jest.clearAllMocks());

describe("abrir em outro app de mapas", () => {
  it("abre pelo geo: e, se falhar, pelo link universal", async () => {
    (Linking.openURL as jest.Mock).mockRejectedValueOnce(new Error("sem app")).mockResolvedValueOnce(true);
    expect(await openInMapsApp(ponto)).toBe(true);
    expect((Linking.openURL as jest.Mock).mock.calls.map((c) => c[0])).toEqual(externalMapUrls(ponto));
    expect(externalMapUrls(ponto)[0]).toBe("geo:-9.556,-35.776?q=-9.556,-35.776");
    expect(walkingDirectionsUrl(ponto)).toContain("travelmode=walking");
  });
  it("não quebra quando nada abre nem com coordenada inválida", async () => {
    (Linking.openURL as jest.Mock).mockRejectedValue(new Error("nada"));
    expect(await openInMapsApp(ponto)).toBe(false);
    expect(await openInMapsApp({ latitude: NaN, longitude: 0 })).toBe(false);
  });
});

describe("rastros no outro app (issue #148)", () => {
  it("manda só as coordenadas, sem nome", () => {
    for (const url of externalMapUrls(ponto)) expect(url).not.toMatch(/\(|label|name|q=[^-\d]/i);
  });
  it("avisa que o outro app guarda histórico e só abre se a pessoa confirmar", async () => {
    answerWith("Cancelar");
    expect(await openInMapsAppAfterWarning(ponto)).toBe("cancelled");
    expect(Linking.openURL).not.toHaveBeenCalled();
    expect((Alert.alert as jest.Mock).mock.calls[0][1]).toBe(MAPS_TRACE_WARNING);
    expect(MAPS_TRACE_WARNING).toMatch(/histórico/);

    answerWith("Abrir");
    (Linking.openURL as jest.Mock).mockResolvedValue(true);
    expect(await openInMapsAppAfterWarning(ponto)).toBe("opened");
    (Linking.openURL as jest.Mock).mockRejectedValue(new Error("nada"));
    expect(await openInMapsAppAfterWarning(ponto)).toBe("failed");
  });
});

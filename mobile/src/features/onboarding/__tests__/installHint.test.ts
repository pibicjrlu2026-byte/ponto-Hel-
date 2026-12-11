import { INSTALL_STEPS, installPlatform } from "../domain/installHint";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15";

describe("dica de instalar o app web (iPhone)", () => {
  it("iPhone no Safari, fora da tela inicial: ensina o caminho do iOS", () => {
    expect(installPlatform({ userAgent: IPHONE, standalone: false })).toBe("ios");
  });
  it("iPad com iPadOS se apresenta como Mac com toque: também é iOS", () => {
    expect(installPlatform({ userAgent: MAC, platform: "MacIntel", maxTouchPoints: 5, standalone: false })).toBe("ios");
  });
  it("Android no navegador: caminho do menu", () => {
    expect(installPlatform({ userAgent: ANDROID, standalone: false })).toBe("android");
  });
  it("já instalado (tela cheia) ou computador: não mostra nada", () => {
    expect(installPlatform({ userAgent: IPHONE, standalone: true })).toBeNull();
    expect(installPlatform({ userAgent: MAC, platform: "MacIntel", maxTouchPoints: 0, standalone: false })).toBeNull();
  });
  it("cada caminho tem três passos curtos e o do iPhone cita Adicionar à Tela de Início", () => {
    expect(INSTALL_STEPS.ios).toHaveLength(3);
    expect(INSTALL_STEPS.android).toHaveLength(3);
    expect(INSTALL_STEPS.ios.map((s) => s.title).join(" ")).toContain("Adicionar à Tela de Início");
  });
});

describe("passos para o estabelecimento", () => {
  it("o último passo fala do ícone do Ponto Helô, não da calculadora", () => {
    const { installSteps } = jest.requireActual("../domain/installHint") as typeof import("../domain/installHint");
    expect(installSteps("ios", true).at(-1)?.text).toBe("O ícone do Ponto Helô na sua tela.");
    expect(installSteps("ios", false).at(-1)?.text).toMatch(/calculadora/);
    expect(installSteps("android", true).map((s) => s.title)).toEqual(installSteps("android", false).map((s) => s.title));
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FALLBACK_TERRITORY, localServices, parseTerritory } from "../territory";

const config = JSON.parse(readFileSync(join(__dirname, "../../../../../backend/public/territorios.json"), "utf8"));

describe("território do build (issue #119)", () => {
  it("o padrão embutido é igual ao território padrão do territorios.json", () => {
    const fromFile = config.territories.find((t: { id: string }) => t.id === config.default);
    expect(parseTerritory(fromFile)).toEqual(FALLBACK_TERRITORY);
  });

  it("aceita outro território só por configuração", () => {
    const outro = parseTerritory({ id: "arapiraca-teste", name: "Arapiraca", center: { lat: -9.75, lng: -36.66 }, zoom: { app: 14 }, timeZone: "America/Maceio" });
    expect(outro).toMatchObject({ id: "arapiraca-teste", center: { lat: -9.75, lng: -36.66 }, zoom: { app: 14, web: 14 }, timeZoneLabel: "America/Maceio", services: [] });
  });

  it("valor estranho volta ao padrão", () => {
    expect(parseTerritory(null)).toBe(FALLBACK_TERRITORY);
    expect(parseTerritory({ id: "x", name: "X", center: { lat: "a", lng: 0 }, zoom: { app: 13 }, timeZone: "UTC" })).toBe(FALLBACK_TERRITORY);
  });

  it("rede local sem repetir 190 e 180", () => {
    expect(localServices(FALLBACK_TERRITORY)).toEqual([{ name: "SAMU", phone: "192" }]);
  });
});

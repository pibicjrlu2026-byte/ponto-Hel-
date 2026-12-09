import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { territories } from "../../src/shared/territory/config.js";
import { isTerritoryId, parseTerritoryConfig } from "../../src/shared/territory/territory.js";
import { dayKey, endOfDay, isDayKey, monthKey, startOfDay } from "../../src/shared/territory/zonedTime.js";
import { TWO_TERRITORIES_RAW, twoTerritories } from "../support/territories.js";

const clone = () => structuredClone(TWO_TERRITORIES_RAW) as { default: string; territories: Record<string, unknown>[] };

describe("territórios (issue #119)", () => {
  it("o territorios.json do repositório carrega e o padrão é a parte alta de Maceió", () => {
    assert.equal(territories.default.id, "maceio-parte-alta");
    assert.deepEqual(territories.default.center, { lat: -9.5605, lng: -35.7845 });
    assert.equal(territories.default.alertRadiusKm, 5);
    assert.equal(territories.default.timeZone, "America/Maceio");
    assert.ok(territories.default.services.some((s) => s.phone === "190"));
  });
  it("o app embute o mesmo arquivo no build (app.config.ts lê backend/public/territorios.json)", () => {
    const appConfig = readFileSync(new URL("../../../mobile/app.config.ts", import.meta.url), "utf8");
    assert.ok(appConfig.includes("backend/public/territorios.json"));
  });
  it("um segundo território funciona só com configuração", () => {
    const t = twoTerritories();
    assert.equal(t.all.length, 2);
    assert.equal(t.byId("arapiraca-teste")?.alertRadiusKm, 2);
    assert.deepEqual(t.byId("arapiraca-teste")?.services, []);
    assert.equal(t.byId("arapiraca-teste")?.timeZoneLabel, "America/Maceio");
    assert.equal(t.at({ lat: -9.75, lng: -36.66 }).id, "arapiraca-teste");
    assert.equal(t.at({ lat: -9.56, lng: -35.78 }).id, "maceio-parte-alta");
    // Fora de todos: o padrão.
    assert.equal(t.at({ lat: -3.7, lng: -38.5 }).id, "maceio-parte-alta");
    assert.equal(t.idOf(undefined), "maceio-parte-alta");
    assert.equal(t.idOf("arapiraca-teste"), "arapiraca-teste");
  });
  it("recusa configuração quebrada", () => {
    const semLista = { default: "x", territories: [] };
    assert.throws(() => parseTerritoryConfig(semLista), /vazia/);
    const padraoErrado = clone();
    padraoErrado.default = "nao-existe";
    assert.throws(() => parseTerritoryConfig(padraoErrado), /padrão/);
    const repetido = clone();
    repetido.territories[1]!.id = "maceio-parte-alta";
    assert.throws(() => parseTerritoryConfig(repetido), /repetido/);
    for (const [field, value] of [["id", "Com Espaço"], ["center", { lat: 200, lng: 0 }], ["zoom", { app: 0, web: 11 }], ["alertRadiusKm", -1], ["timeZone", "Lua/Base"], ["services", [{ name: "x" }]]] as const) {
      const bad = clone();
      bad.territories[0]![field] = value;
      assert.throws(() => parseTerritoryConfig(bad), /formato/, field);
    }
    assert.equal(isTerritoryId("maceio-parte-alta"), true);
    assert.equal(isTerritoryId("../x"), false);
  });
});

describe("datas no fuso do território", () => {
  const TZ = "America/Maceio";
  it("dia e mês locais", () => {
    // 02:00 UTC de 1º de dezembro ainda é 30 de novembro em Maceió (UTC−3).
    const ms = Date.UTC(2026, 11, 1, 2);
    assert.equal(dayKey(ms, TZ), "2026-11-30");
    assert.equal(monthKey(ms, TZ), "2026-11");
  });
  it("meia-noite local e fim do dia", () => {
    assert.equal(startOfDay("2026-12-01", TZ), Date.UTC(2026, 11, 1, 3));
    assert.equal(endOfDay("2026-12-31", TZ), Date.UTC(2027, 0, 1, 3));
    // Fuso com horário de verão.
    assert.equal(startOfDay("2026-07-01", "Europe/Lisbon"), Date.UTC(2026, 5, 30, 23));
  });
  it("valida AAAA-MM-DD de verdade", () => {
    assert.equal(isDayKey("2026-02-28"), true);
    assert.equal(isDayKey("2026-02-30"), false);
    assert.equal(isDayKey("2026-2-1"), false);
    assert.equal(isDayKey(20260101), false);
  });
});

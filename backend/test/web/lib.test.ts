import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  badgeText,
  directionsUrl,
  distanceMeters,
  formatDistance,
  isValidCoords,
  nothingNearby,
  parsePoints,
  platformOf,
  sortPoints,
  telHref,
} from "../../public/lib.js";

const ponto = (over: Record<string, unknown> = {}) => ({
  id: "p1",
  name: "Farmácia Boa Vista",
  activity: "Farmácia",
  address: "Rua A, 10",
  hours: null,
  phone: "(82) 3333-4444",
  lat: -9.6658,
  lng: -35.7353,
  training: { version: 1, completedAt: "2026-12-01T00:00:00.000Z", status: "em_dia" },
  ...over,
});

describe("página pública: leitura da API", () => {
  it("guarda só os campos que a página mostra", () => {
    const [p] = parsePoints({ points: [ponto({ cnpj: "segredo", ownerUid: "u1" })] });
    assert.deepEqual(p, {
      id: "p1",
      name: "Farmácia Boa Vista",
      activity: "Farmácia",
      address: "Rua A, 10",
      hours: null,
      phone: "(82) 3333-4444",
      lat: -9.6658,
      lng: -35.7353,
      training: { status: "em_dia" },
    });
  });

  it("descarta itens malformados ou sem selo válido", () => {
    const body = {
      points: [
        ponto({ id: "ok" }),
        ponto({ id: "" }),
        ponto({ id: "sem-nome", name: "  " }),
        ponto({ id: "lat", lat: 91 }),
        ponto({ id: "texto", lng: "-35" }),
        ponto({ id: "vencida", training: { status: "vencida" } }),
        ponto({ id: "sem-selo", training: null }),
        null,
        "x",
      ],
    };
    assert.deepEqual(parsePoints(body).map((p) => p.id), ["ok"]);
  });

  it("resposta inesperada vira lista vazia", () => {
    for (const body of [null, undefined, "x", {}, { points: "x" }]) assert.deepEqual(parsePoints(body), []);
  });

  it("valida coordenadas", () => {
    assert.ok(isValidCoords(-9.6, -35.7));
    assert.ok(!isValidCoords(-91, 0));
    assert.ok(!isValidCoords(0, 181));
    assert.ok(!isValidCoords("1", 2));
  });
});

describe("página pública: distância e ordem", () => {
  const centro = { lat: -9.6658, lng: -35.7353 };
  const perto = parsePoints({ points: [ponto({ id: "perto", name: "Zeta", lat: -9.6668, lng: -35.7353 })] })[0]!;
  const longe = parsePoints({ points: [ponto({ id: "longe", name: "Alfa", lat: -9.4, lng: -35.7353 })] })[0]!;

  it("calcula a distância em metros", () => {
    assert.equal(Math.round(distanceMeters(centro, centro)), 0);
    assert.ok(Math.abs(distanceMeters(centro, { lat: -9.6748, lng: -35.7353 }) - 1000) < 5);
  });

  it("sem posição: ordem alfabética, sem distância", () => {
    const sorted = sortPoints([perto, longe], null);
    assert.deepEqual(sorted.map((p) => p.id), ["longe", "perto"]);
    assert.equal(sorted[0]!.distanceM, undefined);
    assert.ok(!nothingNearby(sorted));
  });

  it("com posição: do mais perto ao mais longe", () => {
    const sorted = sortPoints([longe, perto], centro);
    assert.deepEqual(sorted.map((p) => p.id), ["perto", "longe"]);
    assert.ok(Math.abs(sorted[0]!.distanceM! - 111) <= 1);
  });

  it("'sem pontos por perto' quando o mais próximo passa de 10 km ou não há pontos", () => {
    assert.ok(!nothingNearby(sortPoints([perto, longe], centro)));
    assert.ok(nothingNearby(sortPoints([longe], centro)));
    assert.ok(nothingNearby([]));
  });

  it("formata a distância em português", () => {
    assert.equal(formatDistance(3), "10 m");
    assert.equal(formatDistance(348), "350 m");
    assert.equal(formatDistance(1234), "1,2 km");
    assert.equal(formatDistance(15_400), "15 km");
  });
});

describe("página pública: selo e links", () => {
  const p = parsePoints({ points: [ponto({ name: "Loja & Cia (centro)" })] })[0]!;

  it("mesmo texto do selo do app", () => {
    assert.equal(badgeText({ status: "em_dia" }), "Ponto com formação em dia");
    assert.equal(badgeText({ status: "atualizacao_pendente" }), "Formação em atualização");
  });

  it("reconhece o sistema pelo navegador", () => {
    assert.equal(platformOf("Mozilla/5.0 (Linux; Android 14; Pixel 8)"), "android");
    assert.equal(platformOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), "ios");
    assert.equal(platformOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), "outro");
  });

  it("'Como chegar' abre o app de mapas de cada sistema", () => {
    assert.equal(directionsUrl(p, "android"), "geo:-9.6658,-35.7353?q=-9.6658,-35.7353(Loja%20%26%20Cia%20%28centro%29)");
    assert.equal(directionsUrl(p, "ios"), "https://maps.apple.com/?daddr=-9.6658,-35.7353&dirflg=w");
    assert.equal(directionsUrl(p, "outro"), "https://www.google.com/maps/dir/?api=1&destination=-9.6658,-35.7353&travelmode=walking");
  });

  it("link de telefone só com dígitos", () => {
    assert.equal(telHref("(82) 3333-4444"), "tel:8233334444");
    assert.equal(telHref("+55 82 99999-0000"), "tel:+5582999990000");
    assert.equal(telHref("sem número"), null);
  });
});

describe("página pública: território (issue #119)", () => {
  it("centro e zoom do território padrão do territorios.json", async () => {
    const { territoryView, FALLBACK_VIEW } = await import("../../public/lib.js");
    const { readFileSync } = await import("node:fs");
    const config = JSON.parse(readFileSync(new URL("../../public/territorios.json", import.meta.url), "utf8"));
    assert.deepEqual(territoryView(config), { center: { lat: -9.5605, lng: -35.7845 }, zoom: 11 });
    const outro = { default: "b", territories: [{ id: "a", center: { lat: 1, lng: 2 }, zoom: { web: 9 } }, { id: "b", center: { lat: -3, lng: -4 }, zoom: { web: 10 } }] };
    assert.deepEqual(territoryView(outro), { center: { lat: -3, lng: -4 }, zoom: 10 });
    assert.deepEqual(territoryView(null), FALLBACK_VIEW);
    assert.deepEqual(territoryView({ territories: [{ center: { lat: 999, lng: 0 }, zoom: { web: 3 } }] }), FALLBACK_VIEW);
  });
});

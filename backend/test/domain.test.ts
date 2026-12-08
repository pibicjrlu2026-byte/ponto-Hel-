import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { alertId, isValidKey, notificationFor } from "../src/domain/alerts.js";
import { clampInt, distanceMeters, parseCoords } from "../src/domain/geo.js";
import { checkFix, filterBatch, parseFix, type Fix } from "../src/domain/location.js";
import { nearest, toPublicPoint } from "../src/domain/points.js";

const NOW = Date.UTC(2026, 11, 8, 12);
const fix = (over: Partial<Fix> = {}): Fix => ({ lat: -9.56, lng: -35.78, accuracy: 10, recordedAt: NOW - 1000, ...over });

describe("geo", () => {
  it("calcula distância e lê coordenadas", () => {
    assert.ok(Math.abs(distanceMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }) - 111_195) < 10);
    assert.deepEqual(parseCoords(new URLSearchParams("lat=-9.5&lng=-35.7")), { lat: -9.5, lng: -35.7 });
    assert.equal(parseCoords(new URLSearchParams("lat=200&lng=0")), null);
    assert.equal(parseCoords(new URLSearchParams("lat=1")), null);
    assert.equal(clampInt("999", 1, 200, 50), 200);
    assert.equal(clampInt(null, 1, 200, 50), 50);
  });
});

describe("pontos públicos", () => {
  it("expõe os campos públicos de ponto aprovado, inclusive o telefone do ponto", () => {
    assert.deepEqual(toPublicPoint("a", { name: "Padaria", status: "liberado", phone: "8299", lat: -9.5, lng: -35.7, hours: "7h" }), {
      id: "a", name: "Padaria", activity: null, address: null, hours: "7h", phone: "8299", lat: -9.5, lng: -35.7,
    });
    assert.equal(toPublicPoint("b", { name: "X", status: "pending", lat: 0, lng: 0 }), null);
  });
  it("ordena pela distância, aplica raio e limite", () => {
    const p = (id: string, lat: number) => ({ id, name: id, activity: null, address: null, hours: null, phone: null, lat, lng: -35.776 });
    const pts = [p("longe", -9.7), p("perto", -9.5561), p("meio", -9.57)];
    assert.deepEqual(nearest(pts, { lat: -9.556, lng: -35.776 }, 5, 10).map((x) => x.id), ["perto", "meio"]);
    assert.equal(nearest(pts, null, null, 2).length, 2);
  });
});

describe("validação de localização", () => {
  it("recusa leitura do futuro, antiga, imprecisa ou fora de ordem", () => {
    assert.equal(checkFix(fix({ recordedAt: NOW + 5 * 60_000 }), NOW, null), "futuro");
    assert.equal(checkFix(fix({ recordedAt: NOW - 3_600_000 }), NOW, null), "antigo");
    assert.equal(checkFix(fix({ accuracy: 5000 }), NOW, null), "impreciso");
    assert.equal(checkFix(fix(), NOW, fix({ recordedAt: NOW })), "fora_de_ordem");
    assert.equal(checkFix(fix(), NOW, null), null);
  });
  it("detecta salto impossível e aceita caminhada", () => {
    const prev = fix({ recordedAt: NOW - 60_000 });
    assert.equal(checkFix(fix({ lat: -8.56 }), NOW, prev), "salto"); // 110 km em 1 min
    assert.equal(checkFix(fix({ lat: -9.5595 }), NOW, prev), null); // ~55 m em 1 min
  });
  it("filtra o lote em ordem e conta os motivos", () => {
    const r = filterBatch([fix({ recordedAt: NOW - 2000 }), { lat: "x" }, fix({ recordedAt: NOW - 3000 }), fix({ recordedAt: NOW - 1000, lat: 10 })], NOW, null);
    assert.equal(r.accepted.length, 2);
    assert.deepEqual(r.rejected, { formato: 1, salto: 1 });
    assert.deepEqual(parseFix({ lat: 1, lng: 2, accuracy: 3, recordedAt: "2026-12-08T12:00:00Z" })?.recordedAt, NOW);
    assert.equal(parseFix(null), null);
  });
});

describe("alertas", () => {
  it("valida a chave e monta ID e notificação sem localização", () => {
    assert.ok(isValidKey("abc12345-x"));
    assert.ok(!isValidKey("curta"));
    assert.equal(alertId("k1234567", "loja"), "k1234567_loja");
    const n = notificationFor("Ana Maria Souza", "contact");
    assert.match(n.body, /^Ana pediu ajuda/);
    assert.doesNotMatch(n.body, /-?\d+\.\d+/);
    assert.equal(notificationFor(" ", "company").title, "Pedido de ajuda no seu ponto");
  });
});

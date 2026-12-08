import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkFix, filterBatch, parseFix, type Fix } from "../../../src/modules/locations/fix.js";
import { NOW } from "../../support/fakes.js";

const fix = (over: Partial<Fix> = {}): Fix => ({ lat: -9.56, lng: -35.78, accuracy: 10, recordedAt: NOW - 1000, ...over });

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
  it("recusa precisão negativa ou horário ausente", () => {
    assert.equal(parseFix({ lat: 1, lng: 2, accuracy: -1, recordedAt: NOW }), null);
    assert.equal(parseFix({ lat: 1, lng: 2, accuracy: 3 }), null);
  });
});

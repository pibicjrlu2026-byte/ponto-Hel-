import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { isValidPointId, toApprovedPoint, visibleOnMap } from "../../src/modules/points/point.js";
import { distanceMeters } from "../../src/shared/geo.js";
import { territories } from "../../src/shared/territory/config.js";
import { parseSeedArgs, TEST_NAME_SUFFIX, TEST_POINTS, TEST_POINTS_SEED, testDecisionDoc, testPointDoc } from "../../scripts/testPointsSeed.js";

const NOW = Date.UTC(2026, 11, 9, 12);
const ctx = { territory: territories.default.id, protocolVersion: 2, now: NOW, timestamp: (ms: number) => ms };
/** Campos que o cadastro pode gravar (firestore.rules, points create). */
const RULES_FIELDS = ["name", "activity", "address", "phone", "hours", "lat", "lng", "territory", "status", "createdAt"];

describe("seed de pontos de teste (issue #177)", () => {
  it("tem de 6 a 8 pontos, com IDs fixos, válidos e sem repetição", () => {
    assert.ok(TEST_POINTS.length >= 6 && TEST_POINTS.length <= 8);
    const ids = TEST_POINTS.map((p) => p.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.ok(isValidPointId(id), id);
  });

  it("todos ficam no território padrão (parte alta de Maceió) e espalhados", () => {
    const t = territories.default;
    for (const p of TEST_POINTS) {
      assert.ok(distanceMeters(t.center, p) / 1000 <= t.areaRadiusKm, p.id);
      assert.equal(territories.at(p).id, t.id);
    }
    for (const a of TEST_POINTS) for (const b of TEST_POINTS) if (a !== b) assert.ok(distanceMeters(a, b) > 1000, `${a.id} perto de ${b.id}`);
  });

  it("o documento aparece no mapa como um ponto aprovado e formado", () => {
    for (const p of TEST_POINTS) {
      const doc = testPointDoc(p, ctx);
      assert.ok(doc.name.endsWith(TEST_NAME_SUFFIX));
      assert.equal(doc.seed, TEST_POINTS_SEED);
      assert.equal(doc.territory, "maceio-parte-alta");
      assert.equal(doc.training.dueAt, null);
      assert.ok(doc.training.score >= 80);
      // Só os campos do cadastro, mais os gravados pelo servidor (training) e a marca.
      assert.deepEqual(Object.keys(doc).filter((k) => !RULES_FIELDS.includes(k)).sort(), ["seed", "training"]);
      const approved = toApprovedPoint(p.id, doc);
      assert.ok(approved);
      const [visible] = visibleOnMap([approved], NOW + 1000);
      assert.equal(visible?.training.status, "em_dia");
      assert.equal(visible?.phone, null);
    }
  });

  it("o registro de aprovação tem todos os critérios", () => {
    const d = testDecisionDoc(ctx);
    assert.equal(d.status, "liberado");
    assert.equal(d.criteria.length, 6);
    assert.equal(d.at, NOW);
  });

  it("lê os argumentos", () => {
    assert.deepEqual(parseSeedArgs(["create"]), { command: "create", keyPath: null, project: null });
    assert.deepEqual(parseSeedArgs(["delete", "--key", "k.json", "--projeto", "p"]), { command: "delete", keyPath: "k.json", project: "p" });
    assert.equal(parseSeedArgs([]), null);
    assert.equal(parseSeedArgs(["apagar"]), null);
    assert.equal(parseSeedArgs(["create", "--key"]), null);
    assert.equal(parseSeedArgs(["create", "--outro", "x"]), null);
  });

  it("o script documenta o uso e não roda sem confirmar o projeto", () => {
    const source = readFileSync(new URL("../../scripts/seed-test-points.ts", import.meta.url), "utf8");
    assert.match(source, /Uso \(a partir de backend\/\)/);
    assert.match(source, /args\.project !== account\.project_id/);
  });
});

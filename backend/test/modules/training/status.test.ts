import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeTrainingStatus, DAY_MS, parsePointTraining, trainingBadge, type PointTraining } from "../../../src/modules/training/status.js";
import { NOW } from "../../support/fakes.js";

const v2 = { version: 2, publishedAt: NOW - 10 * DAY_MS, graceDays: 30 };
const done = (version: number, dueAt: number | null = null): PointTraining => ({ version, completedAt: NOW - 50 * DAY_MS, score: 90, dueAt });

describe("situação da formação", () => {
  it("sem formação: não iniciada e fora do mapa", () => {
    assert.deepEqual(computeTrainingStatus(null, v2, NOW), { state: "nao_iniciada", visibleOnMap: false, dueAt: null });
  });
  it("versão atual concluída: em dia", () => {
    assert.deepEqual(computeTrainingStatus(done(2), v2, NOW), { state: "em_dia", visibleOnMap: true, dueAt: null });
  });
  it("versão antiga dentro do prazo: atualização pendente e ainda no mapa", () => {
    const dueAt = NOW + DAY_MS;
    assert.deepEqual(computeTrainingStatus(done(1, dueAt), v2, NOW), { state: "atualizacao_pendente", visibleOnMap: true, dueAt });
  });
  it("prazo vencido sai do mapa; o limite exato já conta como vencido", () => {
    assert.deepEqual(computeTrainingStatus(done(1, NOW), v2, NOW), { state: "vencida", visibleOnMap: false, dueAt: NOW });
    assert.equal(computeTrainingStatus(done(1, NOW), v2, NOW - 1).state, "atualizacao_pendente");
  });
  it("sem prazo gravado, usa publicação + carência do protocolo", () => {
    const dueAt = v2.publishedAt + 30 * DAY_MS;
    assert.deepEqual(computeTrainingStatus(done(1), v2, NOW), { state: "atualizacao_pendente", visibleOnMap: true, dueAt });
    assert.equal(computeTrainingStatus(done(1), v2, dueAt).state, "vencida");
  });
  it("leitura pública (sem protocolo) usa só o prazo gravado no ponto", () => {
    assert.equal(computeTrainingStatus(done(1), null, NOW).state, "em_dia");
    assert.equal(computeTrainingStatus(done(1, NOW - 1), null, NOW).state, "vencida");
    assert.equal(trainingBadge(done(1, NOW - 1), NOW), null);
    assert.equal(trainingBadge(null, NOW), null);
  });
  it("lê o campo training em Timestamp, texto ISO ou número", () => {
    const completedAt = Date.parse("2026-12-01T00:00:00Z");
    assert.deepEqual(parsePointTraining({ version: 1, completedAt: { toMillis: () => completedAt }, score: 80, dueAt: null }), { version: 1, completedAt, score: 80, dueAt: null });
    assert.deepEqual(parsePointTraining({ version: 1, completedAt: "2026-12-01T00:00:00Z", dueAt: completedAt }), { version: 1, completedAt, score: 0, dueAt: completedAt });
    assert.equal(parsePointTraining({ version: 1, completedAt: "não é data" }), null);
    assert.equal(parsePointTraining({ completedAt }), null);
    assert.equal(parsePointTraining(undefined), null);
    assert.equal(parsePointTraining({ version: 1, completedAt: true }), null);
  });
});

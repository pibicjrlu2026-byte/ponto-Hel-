import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PROTOCOL_V1 } from "../../../src/modules/training/content/protocolo-v1.js";
import { grade, parseAnswers, PASS_THRESHOLD_PERCENT } from "../../../src/modules/training/grading.js";
import { contentHash, DEFAULT_GRACE_DAYS, parseProtocolDraft, publish, withoutAnswers } from "../../../src/modules/training/protocol.js";
import { ALL_RIGHT, DRAFT } from "../../support/trainingFakes.js";

describe("protocolo", () => {
  it("o conteúdo da v1 é válido: 5 módulos com 2 a 3 perguntas e aviso de revisão", () => {
    assert.deepEqual(parseProtocolDraft(PROTOCOL_V1), PROTOCOL_V1);
    assert.equal(PROTOCOL_V1.modules.length, 5);
    assert.ok(PROTOCOL_V1.modules.every((m) => m.questions.length >= 2 && m.questions.length <= 3));
    assert.match(PROTOCOL_V1.reviewNote ?? "", /validado pelas especialistas/);
  });
  it("versão pública não leva o gabarito e o hash muda com o conteúdo", () => {
    const protocol = publish(DRAFT, 3, 1000);
    assert.equal(protocol.version, 3);
    assert.equal(protocol.contentHash, contentHash(DRAFT.modules));
    assert.doesNotMatch(JSON.stringify(withoutAnswers(protocol)), /"answer"/);
    const changed = structuredClone(DRAFT.modules);
    changed[0]!.questions[0]!.answer = 0;
    assert.notEqual(contentHash(changed), protocol.contentHash);
  });
  it("recusa rascunho fora do formato", () => {
    const bad = (patch: (d: ReturnType<typeof structuredClone<typeof DRAFT>>) => void) => {
      const d = structuredClone(DRAFT) as typeof DRAFT & Record<string, unknown>;
      patch(d);
      return parseProtocolDraft(d);
    };
    assert.equal(parseProtocolDraft(null), null);
    assert.equal(bad((d) => { d.modules = []; }), null);
    assert.equal(bad((d) => { d.graceDays = 0; }), null);
    assert.equal(bad((d) => { (d as Record<string, unknown>).reviewNote = 5; }), null);
    assert.equal(bad((d) => { d.modules[0]!.questions[0]!.answer = 9; }), null);
    assert.equal(bad((d) => { d.modules[0]!.questions = []; }), null);
    assert.equal(bad((d) => { d.modules[0]!.id = "Com Espaço"; }), null);
    assert.equal(bad((d) => { d.modules[1]!.id = "acolher"; }), null);
    assert.equal(bad((d) => { d.modules[1]!.questions[1]!.id = "q1"; }), null);
    const { graceDays: _g, ...withoutGrace } = DRAFT;
    assert.equal(parseProtocolDraft(withoutGrace)?.graceDays, DEFAULT_GRACE_DAYS);
  });
});

describe("correção", () => {
  it("aprova a partir de 80% e devolve só acertos por módulo", () => {
    assert.deepEqual(grade(DRAFT.modules, ALL_RIGHT), {
      score: 100, passed: true, threshold: PASS_THRESHOLD_PERCENT,
      modules: [{ moduleId: "acolher", correct: 2, total: 2 }, { moduleId: "rede", correct: 3, total: 3 }],
    });
    const oneWrong = { ...ALL_RIGHT, rede: { q1: 0, q2: 1, q3: 0 } };
    assert.deepEqual([grade(DRAFT.modules, oneWrong).score, grade(DRAFT.modules, oneWrong).passed], [80, true]);
    const twoWrong = { acolher: { q1: 0, q2: 0 }, rede: { q1: 0, q2: 1, q3: 0 } };
    assert.deepEqual([grade(DRAFT.modules, twoWrong).score, grade(DRAFT.modules, twoWrong).passed], [60, false]);
    assert.equal(grade(DRAFT.modules, {}).score, 0);
    assert.equal(grade([], {}).score, 0);
  });
  it("valida o formato das respostas", () => {
    assert.deepEqual(parseAnswers(ALL_RIGHT), ALL_RIGHT);
    assert.equal(parseAnswers([1, 2]), null);
    assert.equal(parseAnswers({ acolher: { q1: "1" } }), null);
    assert.equal(parseAnswers({ acolher: 1 }), null);
    assert.equal(parseAnswers(null), null);
  });
});

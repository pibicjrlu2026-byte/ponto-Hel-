import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PROTOCOL_V1 } from "../../../src/modules/training/content/protocolo-v1.js";
import { LATEST_PROTOCOL, PROTOCOL_V2 } from "../../../src/modules/training/content/protocolo-v2.js";
import { grade } from "../../../src/modules/training/grading.js";
import { needsPublish, parseProtocolDraft, publish } from "../../../src/modules/training/protocol.js";
import { PublishProtocolVersion } from "../../../src/modules/training/publishProtocolVersion.js";
import { DAY_MS } from "../../../src/modules/training/status.js";
import { fixedClock, NOW } from "../../support/fakes.js";
import { MemoryTraining, stamp } from "../../support/trainingFakes.js";

/** Passos do Manual do Funcionário (§3 a §7) que a formação vigente precisa cobrir com perguntas (issue #110). */
const MANUAL_STEPS: { step: string; pattern: RegExp }[] = [
  { step: "aviso de aproximação (vibração)", pattern: /vibr/i },
  { step: "conferir o código de segurança", pattern: /código de segurança/i },
  { step: "sinal de ajuda", pattern: /polegar/i },
  { step: "variar a frase e o gesto", pattern: /variar/i },
  { step: "avisar a segurança ou as câmeras", pattern: /segurança e câmeras|cuida da segurança/i },
  { step: "não deixá-la sozinha", pattern: /ficar com ela/i },
  { step: "oferecer 190 ou 180", pattern: /180/ },
  { step: "acolher sem julgar", pattern: /acolher/i },
  { step: "sigilo", pattern: /fotografar/i },
];

const questionText = (q: { prompt: string; options: string[]; answer: number }) => `${q.prompt} ${q.options[q.answer]}`;
const allRight = (draft: typeof PROTOCOL_V2) =>
  Object.fromEntries(draft.modules.map((m) => [m.id, Object.fromEntries(m.questions.map((q) => [q.id, q.answer]))]));

describe("protocolo v2 (Manual do Funcionário, issue #110)", () => {
  it("é válido, é o conteúdo vigente e mantém o aviso de revisão pelas especialistas", () => {
    assert.deepEqual(parseProtocolDraft(PROTOCOL_V2), PROTOCOL_V2);
    assert.equal(LATEST_PROTOCOL, PROTOCOL_V2);
    assert.match(PROTOCOL_V2.reviewNote ?? "", /validado pelas especialistas/);
    assert.ok(PROTOCOL_V2.modules.every((m) => m.questions.length >= 2));
  });

  for (const { step, pattern } of MANUAL_STEPS) {
    it(`tem pelo menos uma pergunta sobre: ${step}`, () => {
      const questions = PROTOCOL_V2.modules.flatMap((m) => m.questions.map((q) => `${m.title} ${questionText(q)}`));
      assert.ok(questions.some((q) => pattern.test(q)), `nenhuma pergunta cobre "${step}"`);
    });
  }

  it("começa pelo aviso e pelo código e mantém os módulos da v1 sem mudar o texto já publicado", () => {
    assert.deepEqual(PROTOCOL_V2.modules.slice(0, 2).map((m) => m.id), ["aproximacao", "abordagem"]);
    for (const id of ["acolher", "rede", "sigilo", "nao-fazer"]) {
      assert.deepEqual(PROTOCOL_V2.modules.find((m) => m.id === id), PROTOCOL_V1.modules.find((m) => m.id === id), id);
    }
    assert.ok(PROTOCOL_V2.modules.find((m) => m.id === "seguranca")!.questions.length > PROTOCOL_V1.modules.find((m) => m.id === "seguranca")!.questions.length);
  });

  it("o gabarito completo aprova com 100%", () => {
    const result = grade(PROTOCOL_V2.modules, allRight(PROTOCOL_V2));
    assert.deepEqual([result.score, result.passed], [100, true]);
  });

  it("publicar só quando o conteúdo muda", () => {
    const v1 = publish(PROTOCOL_V1, stamp(1));
    assert.equal(needsPublish(null, PROTOCOL_V2), true);
    assert.equal(needsPublish(v1, PROTOCOL_V2), true);
    assert.equal(needsPublish(v1, PROTOCOL_V1), false);
  });

  it("publicada depois da v1: vira a versão 2 e quem tinha a v1 ganha o prazo de atualização", async () => {
    const t = new MemoryTraining();
    t.protocol = publish(PROTOCOL_V1, stamp(1, { publishedAt: NOW - DAY_MS }));
    t.partners.set("padaria", { version: 1, completedAt: NOW - DAY_MS, score: 100, dueAt: null });
    const result = await new PublishProtocolVersion(t, t, t, t, t, fixedClock).execute("equipe", PROTOCOL_V2);
    assert.equal(result.version, 2);
    assert.equal(result.pointsToUpdate, 1);
    assert.equal(t.partners.get("padaria")?.dueAt, NOW + PROTOCOL_V2.graceDays * DAY_MS);
    assert.equal(needsPublish(t.protocol, PROTOCOL_V2), false);
  });
});

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { CheckAnswer } from "../../../src/modules/training/checkAnswer.js";
import { GetTrainingProtocol } from "../../../src/modules/training/getTrainingProtocol.js";
import { protocolUpdatedMessage } from "../../../src/modules/training/notification.js";
import { PublishProtocolVersion } from "../../../src/modules/training/publishProtocolVersion.js";
import { RecordModuleProgress } from "../../../src/modules/training/recordModuleProgress.js";
import { RefreshPointTraining } from "../../../src/modules/training/refreshPointTraining.js";
import { DAY_MS, pointTrainingFromPeople } from "../../../src/modules/training/status.js";
import { SubmitTraining } from "../../../src/modules/training/submitTraining.js";
import { TrainingRejectedError } from "../../../src/modules/training/trainingError.js";
import { trainingViewJson, submitResultJson, publishResultJson } from "../../../src/modules/training/trainingJson.js";
import { fixedClock, NOW } from "../../support/fakes.js";
import { ALL_RIGHT, DRAFT, MemoryTraining } from "../../support/trainingFakes.js";

let t: MemoryTraining;
beforeEach(() => {
  t = new MemoryTraining();
  t.partners.set("padaria", null);
});

const rejectedWith = (reason: string) => (e: unknown) => e instanceof TrainingRejectedError && e.reason === reason;
const submit = () => new SubmitTraining(t, t, t, fixedClock);
const publishVersion = () => new PublishProtocolVersion(t, t, t, t, t, t, fixedClock);

describe("SubmitTraining", () => {
  it("aprovado: grava a formação e o evento concluida", async () => {
    const r = await submit().execute({ uid: "padaria", version: 1, answers: ALL_RIGHT, appVersion: "1.4.0" });
    assert.equal(r.passed, true);
    assert.deepEqual(t.partners.get("padaria"), { version: 1, completedAt: NOW, score: 100, dueAt: null });
    assert.deepEqual(t.events.map((e) => [e.type, e.metadata.score, e.metadata.appVersion]), [["concluida", 100, "1.4.0"]]);
    assert.equal(t.events[0]?.metadata.contentHash, t.protocol?.contentHash);
    assert.equal(submitResultJson(r).training?.completedAt, new Date(NOW).toISOString());
  });
  it("reprovado: não muda o ponto e registra reprovada com a nota", async () => {
    const r = await submit().execute({ uid: "padaria", version: 1, answers: {}, appVersion: "<script>" });
    assert.deepEqual([r.passed, r.score, r.training], [false, 0, null]);
    assert.equal(t.partners.get("padaria"), null);
    assert.deepEqual(t.events.map((e) => [e.type, e.metadata.score, e.metadata.appVersion]), [["reprovada", 0, undefined]]);
  });
  it("idempotente: repetir depois de aprovado não grava de novo", async () => {
    await submit().execute({ uid: "padaria", version: 1, answers: ALL_RIGHT });
    const again = await submit().execute({ uid: "padaria", version: 1, answers: {} });
    assert.deepEqual([again.passed, again.alreadyCompleted, again.score], [true, true, 100]);
    assert.equal(t.events.length, 1);
  });
  it("recusa versão diferente da atual, quem não tem ponto e protocolo ausente", async () => {
    await assert.rejects(submit().execute({ uid: "padaria", version: 2, answers: ALL_RIGHT }), rejectedWith("version_mismatch"));
    await assert.rejects(submit().execute({ uid: "cliente", version: 1, answers: ALL_RIGHT }), rejectedWith("not_a_partner"));
    t.protocol = null;
    await assert.rejects(submit().execute({ uid: "padaria", version: 1, answers: ALL_RIGHT }), rejectedWith("no_protocol"));
  });
});

describe("formação por pessoa (equipe, issue #111)", () => {
  beforeEach(() => {
    t.staff.set("ze", "padaria");
    t.staff.set("rita", "padaria");
  });

  it("cada pessoa da equipe grava a própria formação; eventos ficam no ponto com o uid de quem fez", async () => {
    const ze = await submit().execute({ uid: "ze", version: 1, answers: ALL_RIGHT });
    assert.deepEqual([ze.passed, ze.alreadyCompleted], [true, false]);
    assert.deepEqual(t.partners.get("padaria"), { version: 1, completedAt: NOW, score: 100, dueAt: null }, "o ponto ganha o selo");
    const rita = await submit().execute({ uid: "rita", version: 1, answers: ALL_RIGHT });
    assert.equal(rita.alreadyCompleted, false, "a formação de um não vale pelo outro");
    assert.deepEqual([...t.people.get("padaria")!.keys()], ["ze", "rita"]);
    assert.deepEqual(t.events.map((e) => [e.uid, e.actorUid, e.type]), [["padaria", "ze", "concluida"], ["padaria", "rita", "concluida"]]);
    assert.equal((await submit().execute({ uid: "ze", version: 1, answers: {} })).alreadyCompleted, true);
  });
  it("a situação mostra o selo do ponto e a formação de quem pede", async () => {
    await submit().execute({ uid: "ze", version: 1, answers: ALL_RIGHT });
    const get = new GetTrainingProtocol(t, t, t, fixedClock);
    const ze = trainingViewJson(await get.execute("ze")).status;
    assert.deepEqual([ze?.state, ze?.role, ze?.mine?.version], ["em_dia", "staff", 1]);
    const dona = trainingViewJson(await get.execute("padaria")).status;
    assert.deepEqual([dona?.state, dona?.role, dona?.mine], ["em_dia", "owner", null]);
  });
  it("selo recalculado: sem ninguém formado no ponto, ele sai do mapa", async () => {
    await submit().execute({ uid: "ze", version: 1, answers: ALL_RIGHT });
    t.staff.delete("ze");
    assert.equal(await new RefreshPointTraining(t, t).execute("padaria"), null);
    assert.equal(t.partners.get("padaria"), null);
  });
  it("selo recalculado: vale a formação mais nova de quem ficou", () => {
    const current = { version: 2, publishedAt: NOW - 10 * DAY_MS, graceDays: 30 };
    const v1 = { version: 1, completedAt: NOW - 50 * DAY_MS, score: 90 };
    const v2 = { version: 2, completedAt: NOW - DAY_MS, score: 80 };
    assert.deepEqual(pointTrainingFromPeople([v1, v2], current, null), { ...v2, dueAt: null });
    assert.deepEqual(pointTrainingFromPeople([v1], current, null), { ...v1, dueAt: NOW + 20 * DAY_MS });
    assert.equal(pointTrainingFromPeople([v1], current, { ...v1, dueAt: NOW - DAY_MS })?.dueAt, NOW - DAY_MS, "prazo já gravado é mantido");
    assert.equal(pointTrainingFromPeople([], current, null), null);
  });
});

describe("RecordModuleProgress", () => {
  it("registra início e módulo concluído; recusa módulo inexistente", async () => {
    const progress = new RecordModuleProgress(t, t, t, fixedClock);
    await progress.execute({ uid: "padaria", version: 1 });
    await progress.execute({ uid: "padaria", version: 1, moduleId: "rede" });
    assert.deepEqual(t.events.map((e) => [e.type, e.metadata.moduleId]), [["inicio", undefined], ["modulo_concluido", "rede"]]);
    await assert.rejects(progress.execute({ uid: "padaria", version: 1, moduleId: "outro" }), rejectedWith("unknown_module"));
  });
});

describe("CheckAnswer", () => {
  const check = () => new CheckAnswer(t, t);
  it("diz se acertou e qual era a certa, sem gravar nada", async () => {
    assert.deepEqual(await check().execute({ uid: "padaria", version: 1, moduleId: "rede", questionId: "q1", option: 2 }), { correct: true, answer: 2 });
    assert.deepEqual(await check().execute({ uid: "padaria", version: 1, moduleId: "rede", questionId: "q1", option: 0 }), { correct: false, answer: 2 });
    assert.equal(t.events.length, 0);
  });
  it("recusa módulo, pergunta ou opção inválidos e quem não tem ponto", async () => {
    await assert.rejects(check().execute({ uid: "padaria", version: 1, moduleId: "x", questionId: "q1", option: 0 }), rejectedWith("unknown_module"));
    await assert.rejects(check().execute({ uid: "padaria", version: 1, moduleId: "rede", questionId: "x", option: 0 }), rejectedWith("unknown_question"));
    await assert.rejects(check().execute({ uid: "padaria", version: 1, moduleId: "rede", questionId: "q1", option: 9 }), rejectedWith("unknown_question"));
    await assert.rejects(check().execute({ uid: "padaria", version: 1, moduleId: "rede", questionId: "q1", option: "1" }), rejectedWith("unknown_question"));
    await assert.rejects(check().execute({ uid: "cliente", version: 1, moduleId: "rede", questionId: "q1", option: 0 }), rejectedWith("not_a_partner"));
  });
});

describe("GetTrainingProtocol", () => {
  it("devolve o protocolo sem gabarito e a situação do ponto", async () => {
    const view = await new GetTrainingProtocol(t, t, t, fixedClock).execute("padaria");
    assert.equal(view.status?.state, "nao_iniciada");
    const json = trainingViewJson(view);
    assert.doesNotMatch(JSON.stringify(json), /"answer"/);
    assert.equal(json.protocol?.publishedAt, new Date(t.protocol!.publishedAt).toISOString());
    assert.equal((await new GetTrainingProtocol(t, t, t, fixedClock).execute("cliente")).status, null);
  });
  it("registra vencida_lida uma vez por versão", async () => {
    t.protocol = { ...t.protocol!, version: 2 };
    t.partners.set("padaria", { version: 1, completedAt: NOW - 90 * DAY_MS, score: 90, dueAt: NOW - DAY_MS });
    const get = new GetTrainingProtocol(t, t, t, fixedClock);
    const view = await get.execute("padaria");
    await get.execute("padaria");
    assert.equal(view.status?.state, "vencida");
    assert.equal(view.status?.visibleOnMap, false);
    assert.deepEqual(t.typesOf("padaria"), ["vencida_lida"]);
    assert.equal(trainingViewJson(view).status?.dueAt, new Date(NOW - DAY_MS).toISOString());
  });
  it("sem protocolo publicado", async () => {
    t.protocol = null;
    assert.deepEqual(await new GetTrainingProtocol(t, t, t, fixedClock).execute("padaria"), {
      protocol: null, status: { state: "nao_iniciada", visibleOnMap: false, dueAt: null, completed: null, mine: null, role: "owner" },
    });
  });
});

describe("PublishProtocolVersion", () => {
  beforeEach(() => {
    t.partners.set("em-dia", { version: 1, completedAt: NOW - 10 * DAY_MS, score: 90, dueAt: null });
    t.partners.set("ja-vencida", { version: 1, completedAt: NOW - 400 * DAY_MS, score: 90, dueAt: NOW - DAY_MS });
    t.devicesByUid.set("em-dia", 1);
  });

  it("avisa também a equipe do ponto", async () => {
    t.staff.set("ze", "ja-vencida");
    t.devicesByUid.set("ze", 1);
    const r = await publishVersion().execute("equipe", DRAFT);
    assert.equal(r.notified, 2);
    assert.ok(t.pushes.some((p) => p.uid === "ze"));
    assert.equal(t.events.find((e) => e.uid === "ja-vencida" && e.type === "notificada")?.metadata.sent, 1);
  });

  it("só a equipe publica", async () => {
    await assert.rejects(publishVersion().execute("padaria", DRAFT), rejectedWith("not_admin"));
    assert.equal(t.archive.length, 0);
  });
  it("cria a versão seguinte, dá prazo a quem concluiu a anterior, registra eventos e avisa", async () => {
    const r = await publishVersion().execute("equipe", { ...DRAFT, graceDays: 15 });
    assert.deepEqual([r.version, r.pointsToUpdate, r.notified], [2, 2, 1]);
    assert.equal(t.protocol?.version, 2);
    assert.equal(t.archive[0]?.graceDays, 15);
    assert.equal(t.partners.get("em-dia")?.dueAt, NOW + 15 * DAY_MS);
    assert.equal(t.partners.get("ja-vencida")?.dueAt, NOW - DAY_MS, "prazo já vencido não é renovado");
    assert.equal(t.partners.get("padaria"), null, "quem nunca concluiu não ganha prazo");
    assert.deepEqual(t.typesOf("em-dia"), ["versao_publicada", "notificada"]);
    assert.deepEqual(t.events.filter((e) => e.type === "notificada").map((e) => [e.uid, e.metadata.sent, e.actorUid]), [["em-dia", 1, "equipe"], ["ja-vencida", 0, "equipe"]]);
    const push = t.pushes.find((p) => p.uid === "em-dia")!.message;
    assert.match(push.body, /^O protocolo de formação foi atualizado\. Conclua até \d{2}\/\d{2} para continuar no mapa\.$/);
    assert.deepEqual(push.data, { type: "training", version: "2" });
    assert.match(t.pushes.find((p) => p.uid === "ja-vencida")!.message.body, /voltar ao mapa/);
    assert.equal(publishResultJson(r).publishedAt, new Date(NOW).toISOString());
  });
  it("a primeira publicação vira a versão 1", async () => {
    t.protocol = null;
    assert.equal((await publishVersion().execute("equipe", DRAFT)).version, 1);
  });
  it("a data do aviso sai no fuso de Maceió", () => {
    assert.match(protocolUpdatedMessage(2, Date.UTC(2027, 0, 7, 2), 0).body, /Conclua até 06\/01 /);
  });
});

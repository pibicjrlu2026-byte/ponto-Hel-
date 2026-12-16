import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { CheckAnswer } from "../../../src/modules/training/checkAnswer.js";
import { GetTrainingProtocol } from "../../../src/modules/training/getTrainingProtocol.js";
import { protocolUpdatedMessage } from "../../../src/modules/training/notification.js";
import { PublishProtocolVersion } from "../../../src/modules/training/publishProtocolVersion.js";
import { RecordModuleProgress } from "../../../src/modules/training/recordModuleProgress.js";
import { RetireProtocol } from "../../../src/modules/training/retireProtocol.js";
import { TrainingSeal } from "../../../src/modules/training/trainingSeal.js";
import { DAY_MS, GRACE_MS } from "../../../src/modules/training/status.js";
import { SubmitTraining } from "../../../src/modules/training/submitTraining.js";
import { TrainingRejectedError } from "../../../src/modules/training/trainingError.js";
import { trainingViewJson, submitResultJson, publishResultJson } from "../../../src/modules/training/trainingJson.js";
import { fixedClock, NOW } from "../../support/fakes.js";
import { ALL_RIGHT, completed, DRAFT, MemoryTraining } from "../../support/trainingFakes.js";

let t: MemoryTraining;
beforeEach(() => {
  t = new MemoryTraining();
  t.partners.set("padaria", null);
});

const rejectedWith = (reason: string) => (e: unknown) => e instanceof TrainingRejectedError && e.reason === reason;
const getTraining = () => new GetTrainingProtocol(new TrainingSeal(t, t), t, fixedClock);
const submit = () => new SubmitTraining(t, t, t, fixedClock);
const publishVersion = () => new PublishProtocolVersion(t, t, t, t, t, fixedClock);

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

describe("selo só da conta do ponto (issue #182)", () => {
  it("outra conta não faz a formação por um ponto nem muda o selo dele", async () => {
    await assert.rejects(submit().execute({ uid: "ze", version: 1, answers: ALL_RIGHT }), rejectedWith("not_a_partner"));
    assert.equal(t.partners.get("padaria"), null);
    assert.equal((await getTraining().execute("ze")).status, null);
  });
  it("a situação mostra o selo e a formação da conta do ponto", async () => {
    await submit().execute({ uid: "padaria", version: 1, answers: ALL_RIGHT });
    const dona = trainingViewJson(await getTraining().execute("padaria")).status;
    assert.deepEqual([dona?.state, dona?.role, dona?.mine?.version], ["em_dia", "owner", 1]);
    assert.deepEqual(t.events.map((e) => [e.uid, e.actorUid, e.type]), [["padaria", "padaria", "concluida"]]);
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
    const view = await getTraining().execute("padaria");
    assert.equal(view.status?.state, "nao_iniciada");
    const json = trainingViewJson(view);
    assert.doesNotMatch(JSON.stringify(json), /"answer"/);
    assert.equal(json.protocol?.publishedAt, new Date(t.protocol!.publishedAt).toISOString());
    assert.equal((await getTraining().execute("cliente")).status, null);
  });
  it("registra vencida_lida uma vez por versão", async () => {
    t.protocol = { ...t.protocol!, version: 2 };
    t.partners.set("padaria", { version: 1, completedAt: NOW - 90 * DAY_MS, score: 90, dueAt: NOW - DAY_MS });
    t.completions.set("padaria", [completed(1)]);
    const get = getTraining();
    const view = await get.execute("padaria");
    await get.execute("padaria");
    assert.equal(view.status?.state, "vencida");
    assert.equal(view.status?.visibleOnMap, false);
    assert.deepEqual(t.typesOf("padaria"), ["vencida_lida"]);
    assert.equal(trainingViewJson(view).status?.dueAt, new Date(NOW - DAY_MS).toISOString());
  });
  it("sem protocolo publicado", async () => {
    t.protocol = null;
    assert.deepEqual(await getTraining().execute("padaria"), {
      protocol: null, protocols: [], history: [], status: { state: "nao_iniciada", visibleOnMap: false, dueAt: null, completed: null, mine: null, role: "owner" },
    });
  });
});

describe("PublishProtocolVersion", () => {
  beforeEach(() => {
    t.partners.set("em-dia", { version: 1, completedAt: NOW - 10 * DAY_MS, score: 90, dueAt: null });
    t.partners.set("ja-vencida", { version: 1, completedAt: NOW - 400 * DAY_MS, score: 90, dueAt: NOW - DAY_MS });
    t.devicesByUid.set("em-dia", 1);
  });

  it("avisa só a conta de cada ponto", async () => {
    t.devicesByUid.set("ja-vencida", 1);
    const r = await publishVersion().execute("equipe", DRAFT);
    assert.equal(r.notified, 2);
    assert.deepEqual(t.pushes.map((p) => p.uid).sort(), ["em-dia", "ja-vencida"]);
    assert.equal(t.events.find((e) => e.uid === "ja-vencida" && e.type === "notificada")?.metadata.sent, 1);
  });

  it("só a equipe publica", async () => {
    await assert.rejects(publishVersion().execute("padaria", DRAFT), rejectedWith("not_admin"));
    assert.equal(t.archive.length, 0);
  });
  it("cria a versão seguinte, dá prazo a quem concluiu a anterior, registra eventos e avisa", async () => {
    const r = await publishVersion().execute("equipe", DRAFT);
    assert.deepEqual([r.version, r.pointsToUpdate, r.notified], [2, 2, 1]);
    assert.equal(t.protocol?.version, 2);
    assert.equal(t.archive[0]?.graceDays, 2);
    assert.equal(t.partners.get("em-dia")?.dueAt, NOW + 48 * 60 * 60_000);
    assert.equal(t.partners.get("ja-vencida")?.dueAt, NOW - DAY_MS, "prazo já vencido não é renovado");
    assert.equal(t.partners.get("padaria"), null, "quem nunca concluiu não ganha prazo");
    assert.deepEqual(t.typesOf("em-dia"), ["versao_publicada", "notificada"]);
    assert.deepEqual(t.events.filter((e) => e.type === "notificada").map((e) => [e.uid, e.metadata.sent, e.actorUid]), [["em-dia", 1, "equipe"], ["ja-vencida", 0, "equipe"]]);
    const push = t.pushes.find((p) => p.uid === "em-dia")!.message;
    assert.match(push.body, /^Há uma formação nova ou atualizada para o seu ponto\. Conclua até \d{2}\/\d{2} às \d{2}:\d{2} para continuar no mapa\.$/);
    assert.deepEqual(push.data, { type: "training", version: "2" });
    assert.match(t.pushes.find((p) => p.uid === "ja-vencida")!.message.body, /voltar ao mapa/);
    assert.equal(publishResultJson(r).publishedAt, new Date(NOW).toISOString());
  });
  it("a primeira publicação vira a versão 1", async () => {
    t.protocol = null;
    assert.equal((await publishVersion().execute("equipe", DRAFT)).version, 1);
  });
  it("a data do aviso sai no fuso de Maceió", () => {
    assert.match(protocolUpdatedMessage(2, Date.UTC(2027, 0, 7, 2), 0).body, /Conclua até 06\/01 às 23:00 /);
  });
});

describe("48 horas, versões e vários protocolos", () => {
  const extra = { protocolId: "p-1", name: "Primeiros socorros" };
  const seal = (over = {}) => ({ version: 1, completedAt: NOW - 50 * DAY_MS, score: 90, dueAt: null, ...over });
  beforeEach(() => {
    t.partners.set("antigo", seal());
    t.completions.set("antigo", [completed(1)]);
  });
  const view = async (uid: string) => trainingViewJson(await getTraining().execute(uid));

  it("ponto antigo: 48 h no mapa, o histórico guarda a versão 1 e concluir a 2 tira o prazo", async () => {
    await publishVersion().execute("equipe", DRAFT);
    let v = await view("antigo");
    assert.deepEqual([v.status?.state, v.status?.visibleOnMap, v.status?.dueAt], ["atualizacao_pendente", true, new Date(NOW + GRACE_MS).toISOString()]);
    assert.deepEqual(v.protocols.map((p) => [p.pending, p.completed?.version]), [[true, 1]]);
    await submit().execute({ uid: "antigo", version: 2, answers: ALL_RIGHT });
    v = await view("antigo");
    assert.deepEqual([v.status?.state, v.status?.dueAt, v.history.map((h) => h.version)], ["em_dia", null, [2, 1]]);
  });
  it("ponto novo só faz a versão de agora", async () => {
    await publishVersion().execute("equipe", DRAFT);
    const v = await view("padaria");
    assert.deepEqual([v.status?.state, v.status?.dueAt, v.protocols.map((p) => p.protocol.version)], ["nao_iniciada", null, [2]]);
    await submit().execute({ uid: "padaria", version: 2, answers: ALL_RIGHT });
    assert.deepEqual((await view("padaria")).history.map((h) => h.version), [2]);
    assert.equal(t.partners.get("padaria")?.dueAt, null);
  });
  it("segundo protocolo no ar: o antigo ganha 48 h; o novo só entra no mapa com os dois", async () => {
    const r = await publishVersion().execute("equipe", DRAFT, extra);
    assert.deepEqual([r.version, t.protocol?.version, r.pointsToUpdate], [1, 1, 1]);
    assert.equal(t.partners.get("antigo")?.dueAt, NOW + GRACE_MS);
    const first = await submit().execute({ uid: "padaria", version: 1, answers: ALL_RIGHT });
    assert.deepEqual([first.remaining, t.partners.get("padaria")], [["Primeiros socorros"], null]);
    const second = await submit().execute({ uid: "padaria", protocolId: "p-1", version: 1, answers: ALL_RIGHT });
    assert.deepEqual([second.remaining, t.partners.get("padaria")?.dueAt], [[], null]);
  });
  it("concluir um de dois pendentes não para o relógio do outro", async () => {
    await publishVersion().execute("equipe", DRAFT);
    await publishVersion().execute("equipe", DRAFT, extra);
    await submit().execute({ uid: "antigo", version: 2, answers: ALL_RIGHT });
    assert.equal(t.partners.get("antigo")?.dueAt, NOW + GRACE_MS);
  });
  it("reenviar o mesmo pedido não cria versão; versão mudada por outra pessoa é recusada", async () => {
    const target = { requestId: "pedido-1", expectedVersion: 1 };
    const a = await publishVersion().execute("equipe", DRAFT, target);
    const pushes = t.pushes.length;
    const b = await publishVersion().execute("equipe", DRAFT, target);
    assert.deepEqual([a.version, b.version, t.archive.length, t.pushes.length], [2, 2, 1, pushes]);
    await assert.rejects(publishVersion().execute("equipe", DRAFT, { requestId: "pedido-2", expectedVersion: 1 }), rejectedWith("version_conflict"));
  });
  it("duas publicações ao mesmo tempo: só uma vira versão", async () => {
    const results = await Promise.allSettled([publishVersion().execute("equipe", DRAFT), publishVersion().execute("equipe", DRAFT)]);
    assert.deepEqual([results.filter((r) => r.status === "fulfilled").length, t.archive.length], [1, 1]);
  });
  it("tirar do ar libera quem só devia aquele protocolo, mesmo vencido; o principal não sai", async () => {
    await publishVersion().execute("equipe", DRAFT, extra);
    t.partners.set("antigo", seal({ dueAt: NOW - 1 }));
    const retire = new RetireProtocol(t, t, t, new TrainingSeal(t, t));
    await retire.execute("equipe", "p-1");
    assert.equal(t.partners.get("antigo")?.dueAt, null);
    await assert.rejects(retire.execute("equipe", "padrao"), rejectedWith("default_protocol"));
    await assert.rejects(retire.execute("antigo", "p-1"), rejectedWith("not_admin"));
    assert.equal((await publishVersion().execute("equipe", DRAFT, extra)).version, 2, "voltar ao ar continua a numeração");
  });
  it("prazo que não chegou a ser gravado é recalculado pela data da publicação", async () => {
    await publishVersion().execute("equipe", DRAFT);
    t.partners.set("antigo", seal());
    await view("antigo");
    assert.equal(t.partners.get("antigo")?.dueAt, NOW + GRACE_MS);
  });
  it("protocolo inexistente ou com id inválido é recusado", async () => {
    await assert.rejects(submit().execute({ uid: "antigo", protocolId: "p-9", version: 1, answers: {} }), rejectedWith("no_protocol"));
    await assert.rejects(submit().execute({ uid: "antigo", protocolId: "../x", version: 1, answers: {} }), rejectedWith("protocol_not_found"));
  });
});

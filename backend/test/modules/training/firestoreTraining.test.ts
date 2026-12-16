import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { FirestoreAdminDirectory } from "../../../src/modules/account/infra/firestoreAdminDirectory.js";
import { FirestorePartnerTrainingRepository } from "../../../src/modules/training/infra/firestorePartnerTrainingRepository.js";
import { FirestoreProtocolRepository } from "../../../src/modules/training/infra/firestoreProtocolRepository.js";
import { FirestoreTrainingEventLog } from "../../../src/modules/training/infra/firestoreTrainingEventLog.js";
import { TrainingSeal } from "../../../src/modules/training/trainingSeal.js";
import { publish } from "../../../src/modules/training/protocol.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { NOW } from "../../support/fakes.js";
import { completed, DRAFT, stamp } from "../../support/trainingFakes.js";

let fake: FakeFirestore;
beforeEach(() => {
  fake = new FakeFirestore(() => NOW);
});

describe("formação no Firestore", () => {
  it("publica: documento público sem gabarito, gabarito e arquivo separados", async () => {
    const repo = new FirestoreProtocolRepository(fake.asFirestore());
    assert.equal(await repo.current(), null);
    const protocol = publish(DRAFT, stamp(1));
    await repo.publish(protocol);
    assert.doesNotMatch(JSON.stringify(fake.store.get("training/current")), /"answer"/);
    assert.deepEqual(fake.store.get("trainingAnswers/1")?.answers, { acolher: { q1: 1, q2: 0 }, rede: { q1: 2, q2: 1, q3: 0 } });
    assert.equal((fake.store.get("trainingVersions/1")?.modules as typeof DRAFT.modules)[0]?.questions[0]?.answer, 1);
    assert.deepEqual(await repo.current(), protocol);
    fake.store.delete("trainingAnswers/1");
    assert.equal((await repo.current())?.modules[0]?.questions[0]?.answer, -1);
  });
  it("protocolo adicional tem documento, gabarito e arquivo próprios; versão repetida é recusada; fora do ar some", async () => {
    const repo = new FirestoreProtocolRepository(fake.asFirestore());
    await repo.publish(publish(DRAFT, stamp(1)));
    const extra = publish(DRAFT, stamp(1, { id: "p-1", name: "Primeiros socorros" }));
    assert.deepEqual([await repo.publish(extra), await repo.publish(extra)], [true, false]);
    assert.deepEqual((await repo.published()).map((p) => [p.id, p.version]), [["padrao", 1], ["p-1", 1]]);
    assert.ok(fake.store.has("trainingVersions/p-1-v1") && fake.store.has("trainingVersions/1"));
    assert.deepEqual(await repo.current("p-1"), extra);
    await repo.retire("p-1");
    assert.deepEqual([await repo.current("p-1"), await repo.lastVersion("p-1"), (await repo.published()).length], [null, 1, 1]);
  });
  it("principal gravado antes de haver vários protocolos continua valendo", async () => {
    fake.store.set("training/current", { version: 3, publishedAt: Timestamp.fromMillis(NOW), graceDays: 30, contentHash: "h", reviewNote: null, modules: [] });
    const repo = new FirestoreProtocolRepository(fake.asFirestore());
    assert.deepEqual((await repo.published()).map((p) => [p.id, p.name, p.version]), [["padrao", "Formação básica", 3]]);
    assert.equal(await repo.publish(publish(DRAFT, stamp(4))), true);
  });
  it("histórico: a conclusão antiga passa para lá e nunca é sobrescrita", async () => {
    const repo = new FirestorePartnerTrainingRepository(fake.asFirestore());
    const old = { version: 1, completedAt: Timestamp.fromMillis(NOW - 9000), score: 85 };
    fake.store.set("points/padaria", { name: "Padaria", status: "liberado", training: { ...old, dueAt: null } });
    assert.deepEqual((await repo.findTrainee("padaria"))?.completions.map((c) => [c.protocolId, c.version, c.score]), [["padrao", 1, 85]], "legado: selo sem registro por pessoa é da dona");
    const seal = { version: 2, completedAt: NOW, score: 100, dueAt: null };
    assert.equal(await repo.saveCompletion("padaria", completed(2, { completedAt: NOW, score: 100 }), seal), true);
    assert.equal(await repo.saveCompletion("padaria", completed(2, { score: 10 }), { ...seal, score: 10 }), false);
    const now = await repo.findTrainee("padaria");
    assert.deepEqual([now?.completions.map((c) => [c.version, c.score]).sort(), now?.point.training], [[[1, 85], [2, 100]], seal]);
    assert.equal(fake.store.get("points/padaria/trainees/padaria")?.version, 2);
    assert.equal(fake.store.get("points/padaria")?.name, "Padaria");
    await repo.startGrace(["padaria"], NOW + 5000);
    assert.deepEqual((await repo.listSealed()).map((p) => [p.uid, p.training?.dueAt]), [["padaria", NOW + 5000]]);
  });
  it("conta sem ponto faz a formação; o selo vai para o ponto quando ele existir", async () => {
    const repo = new FirestorePartnerTrainingRepository(fake.asFirestore());
    const protocols = new FirestoreProtocolRepository(fake.asFirestore());
    await protocols.publish(publish(DRAFT, stamp(1)));
    const seal = new TrainingSeal(protocols, repo);
    fake.store.set("users/loja", { role: "company" });
    fake.store.set("users/maria", { role: "user" });
    assert.deepEqual([await repo.findTrainee("maria"), await repo.findTrainee("ninguem")], [null, null]);
    await repo.saveCompletion("loja", completed(1), { version: 1, completedAt: NOW, score: 90, dueAt: null });
    assert.equal(fake.store.has("points/loja"), false);
    assert.equal((await seal.sync("loja")).trainee?.point.training?.score, 90);
    assert.equal(fake.store.has("points/loja"), false);
    fake.store.set("points/loja", { name: "Loja", status: "pending" });
    await seal.sync("loja");
    assert.equal((fake.store.get("points/loja")?.training as { score: number }).score, 90);
  });
  it("eventos só de inclusão, sem campos indefinidos", async () => {
    const log = new FirestoreTrainingEventLog(fake.asFirestore());
    await log.append("padaria", { type: "concluida", version: 1, at: NOW, actorUid: "padaria", metadata: { contentHash: "h", score: 90, appVersion: undefined } });
    await log.append("padaria", { type: "versao_publicada", version: 2, at: NOW, actorUid: "equipe", metadata: { contentHash: "h", dueAt: NOW } });
    const stored = [...fake.store.entries()].filter(([k]) => k.startsWith("points/padaria/trainingEvents/")).map(([, v]) => v);
    assert.equal(stored.length, 2);
    assert.deepEqual(stored[0]?.metadata, { contentHash: "h", score: 90 });
    assert.ok(stored[1]?.metadata && (stored[1].metadata as { dueAt: Timestamp }).dueAt.toMillis() === NOW);
    assert.equal(await log.has("padaria", "concluida", 1), true);
    assert.equal(await log.has("padaria", "concluida", 2), false);
  });
  it("admins/{uid} define a equipe", async () => {
    fake.store.set("admins/equipe", {});
    const admins = new FirestoreAdminDirectory(fake.asFirestore());
    assert.equal(await admins.isAdmin("equipe"), true);
    assert.equal(await admins.isAdmin("padaria"), false);
  });
});

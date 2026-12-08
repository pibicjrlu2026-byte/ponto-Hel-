import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { FirestoreAdminDirectory } from "../../../src/modules/account/infra/firestoreAdminDirectory.js";
import { FirestorePartnerTrainingRepository } from "../../../src/modules/training/infra/firestorePartnerTrainingRepository.js";
import { FirestoreProtocolRepository } from "../../../src/modules/training/infra/firestoreProtocolRepository.js";
import { FirestoreTrainingEventLog } from "../../../src/modules/training/infra/firestoreTrainingEventLog.js";
import { publish } from "../../../src/modules/training/protocol.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { NOW } from "../../support/fakes.js";
import { DRAFT } from "../../support/trainingFakes.js";

let fake: FakeFirestore;
beforeEach(() => {
  fake = new FakeFirestore(() => NOW);
});

describe("formação no Firestore", () => {
  it("publica: documento público sem gabarito, gabarito e arquivo separados", async () => {
    const repo = new FirestoreProtocolRepository(fake.asFirestore());
    assert.equal(await repo.current(), null);
    const protocol = publish(DRAFT, 1, NOW);
    await repo.publish(protocol);
    assert.doesNotMatch(JSON.stringify(fake.store.get("training/current")), /"answer"/);
    assert.deepEqual(fake.store.get("trainingAnswers/1")?.answers, { acolher: { q1: 1, q2: 0 }, rede: { q1: 2, q2: 1, q3: 0 } });
    assert.equal((fake.store.get("trainingVersions/1")?.modules as typeof DRAFT.modules)[0]?.questions[0]?.answer, 1);
    assert.deepEqual(await repo.current(), protocol);
    fake.store.delete("trainingAnswers/1");
    assert.equal((await repo.current())?.modules[0]?.questions[0]?.answer, -1);
  });
  it("campo training do ponto: conclusão, prazo e busca por versão antiga", async () => {
    const repo = new FirestorePartnerTrainingRepository(fake.asFirestore());
    fake.store.set("points/padaria", { name: "Padaria", status: "liberado" });
    fake.store.set("points/mercado", { name: "Mercado", training: { version: 2, completedAt: Timestamp.fromMillis(NOW), score: 90, dueAt: null } });
    assert.equal(await repo.find("ninguem"), null);
    assert.deepEqual(await repo.find("padaria"), { uid: "padaria", training: null });
    await repo.saveCompletion("padaria", "padaria", { version: 1, completedAt: NOW - 1000, score: 80, dueAt: null });
    assert.equal(fake.store.get("points/padaria")?.name, "Padaria");
    assert.deepEqual((await repo.listCompletedBefore(2)).map((p) => p.uid), ["padaria"]);
    await repo.setDueAt("padaria", NOW + 5000);
    assert.deepEqual((await repo.find("padaria"))?.training, { version: 1, completedAt: NOW - 1000, score: 80, dueAt: NOW + 5000 });
  });
  it("formação por pessoa: dona, equipe e quem saiu da equipe", async () => {
    const repo = new FirestorePartnerTrainingRepository(fake.asFirestore());
    fake.store.set("points/padaria", { name: "Padaria", status: "liberado" });
    fake.store.set("staff/ze", { pointUid: "padaria", name: "Zé" });
    fake.store.set("staff/rita", { pointUid: "padaria", name: "Rita" });
    assert.deepEqual(await repo.findTrainee("ze"), { personUid: "ze", role: "staff", point: { uid: "padaria", training: null }, personal: null });
    assert.equal((await repo.findTrainee("padaria"))?.role, "owner");
    assert.equal(await repo.findTrainee("ninguem"), null);
    await repo.saveCompletion("padaria", "ze", { version: 1, completedAt: NOW, score: 90, dueAt: null });
    await repo.saveCompletion("padaria", "rita", { version: 1, completedAt: NOW - 5, score: 70, dueAt: null });
    assert.deepEqual((await repo.findTrainee("ze"))?.personal, { version: 1, completedAt: NOW, score: 90 });
    assert.equal((await repo.find("padaria"))?.training?.score, 70, "o selo é da última conclusão gravada");
    fake.store.delete("staff/rita");
    assert.deepEqual(await repo.listPeople("padaria"), [{ version: 1, completedAt: NOW, score: 90 }], "quem saiu não conta");
    await repo.replaceTraining("padaria", null);
    assert.equal("training" in fake.store.get("points/padaria")!, false);
  });
  it("legado: selo sem registros por pessoa é da dona e é guardado quando a equipe conclui", async () => {
    const repo = new FirestorePartnerTrainingRepository(fake.asFirestore());
    const antiga = { version: 1, completedAt: Timestamp.fromMillis(NOW - 9000), score: 85, dueAt: null };
    fake.store.set("points/padaria", { name: "Padaria", training: antiga });
    fake.store.set("staff/ze", { pointUid: "padaria", name: "Zé" });
    assert.deepEqual((await repo.findTrainee("padaria"))?.personal, { version: 1, completedAt: NOW - 9000, score: 85 });
    assert.deepEqual(await repo.listPeople("padaria"), [{ version: 1, completedAt: NOW - 9000, score: 85 }]);
    await repo.saveCompletion("padaria", "ze", { version: 1, completedAt: NOW, score: 100, dueAt: null });
    assert.equal((fake.store.get("points/padaria/trainees/padaria")?.completedAt as Timestamp).toMillis(), NOW - 9000);
    assert.equal((await repo.listPeople("padaria")).length, 2);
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

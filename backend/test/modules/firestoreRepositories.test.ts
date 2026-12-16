import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { FirestoreProfileRepository } from "../../src/modules/account/infra/firestoreProfileRepository.js";
import { FirestoreAlertRepository } from "../../src/modules/alerts/infra/firestoreAlertRepository.js";
import { FirestoreNotificationLog } from "../../src/modules/alerts/infra/firestoreNotificationLog.js";
import { FirestoreDeviceRepository } from "../../src/modules/devices/infra/firestoreDeviceRepository.js";
import { FirestoreLastLocationRepository } from "../../src/modules/locations/infra/firestoreLastLocationRepository.js";
import { FirestorePointsReader } from "../../src/modules/points/infra/firestorePointsReader.js";
import { FakeFirestore } from "../support/fakeFirestore.js";
import { fixNearShop as fix, NOW } from "../support/fakes.js";

let fake: FakeFirestore;
beforeEach(() => {
  fake = new FakeFirestore(() => NOW);
});

const alert = { id: "pedido-0001_loja", fromUid: "ana", fromName: "Ana", toType: "company" as const, toUid: "loja", lat: -9.5, lng: -35.7 };

describe("repositórios do Firestore", () => {
  it("perfil e contatos", async () => {
    const repo = new FirestoreProfileRepository(fake.asFirestore());
    fake.store.set("users/ana", { name: "Ana", role: "user" });
    fake.store.set("users/ana/contacts/bia", {});
    assert.deepEqual(await repo.get("ana"), { uid: "ana", name: "Ana", role: "user" });
    assert.equal(await repo.get("ninguem"), null);
    assert.deepEqual(await repo.contactsOf("ana"), ["bia"]);
  });
  it("só pontos liberados", async () => {
    fake.store.set("points/loja", { name: "Padaria", status: "liberado", lat: -9.5, lng: -35.7 });
    fake.store.set("points/x", { name: "X", status: "pendente", lat: 0, lng: 0 });
    fake.store.set("points/sem-coord", { name: "Y", status: "liberado" });
    assert.deepEqual((await new FirestorePointsReader(fake.asFirestore()).listApproved()).map((p) => p.id), ["loja"]);
  });
  it("alerta idempotente, alertas abertos e trajeto", async () => {
    const repo = new FirestoreAlertRepository(fake.asFirestore());
    assert.equal(await repo.createIfAbsent(alert), true);
    assert.equal(await repo.createIfAbsent(alert), false);
    assert.equal(fake.store.get(`alerts/${alert.id}`)?.fromName, undefined, "estabelecimento não recebe o nome");
    await repo.createIfAbsent({ ...alert, id: "pedido-0001_bia", toType: "contact", toUid: "bia" });
    assert.equal(fake.store.get("alerts/pedido-0001_bia")?.fromName, "Ana");
    fake.store.set("alerts/antigo_bia", { fromUid: "ana", status: "open" });
    fake.store.set("alerts/fechado_bia", { ...fake.store.get(`alerts/${alert.id}`), status: "closed" });
    assert.deepEqual((await repo.openAlertIdsFrom("ana", NOW - 1000)).sort(), ["pedido-0001_bia", alert.id]);
    await repo.appendLocations(alert.id, [fix({ recordedAt: NOW - 2000 }), fix({ lat: -9.6 })]);
    assert.equal([...fake.store.keys()].filter((k) => k.startsWith(`alerts/${alert.id}/locations/`)).length, 2);
    assert.equal(fake.store.get(`alerts/${alert.id}`)?.lat, -9.6);
    const broken = { doc: () => ({}), batch: () => ({ create: () => undefined, commit: async () => { throw new Error("rede"); } }) };
    await assert.rejects(new FirestoreAlertRepository(broken as never).createIfAbsent(alert));
  });
  it("alerta para o ponto não leva uid nem nome; quem enviou fica em alertSenders (issue #149)", async () => {
    const repo = new FirestoreAlertRepository(fake.asFirestore());
    await repo.createIfAbsent(alert);
    await repo.createIfAbsent({ ...alert, id: "pedido-0002_loja" });
    const doc = fake.store.get(`alerts/${alert.id}`)!;
    assert.equal(doc.fromUid, undefined);
    assert.equal(doc.fromName, undefined);
    assert.deepEqual(Object.keys(doc).sort(), ["createdAt", "lat", "lng", "source", "status", "toType", "toUid"]);
    assert.equal(fake.store.get(`alertSenders/${alert.id}`)?.fromUid, "ana");
    assert.deepEqual((await repo.openAlertIdsFrom("ana", 0)).sort(), [alert.id, "pedido-0002_loja"]);
    assert.deepEqual(await repo.openAlertIdsFrom("bia", 0), []);
  });
  it("ela encerra: some a posição do alerta e o trajeto é apagado (issue #146)", async () => {
    const repo = new FirestoreAlertRepository(fake.asFirestore());
    await repo.createIfAbsent(alert);
    await repo.appendLocations(alert.id, [fix()]);
    await repo.closeBySender(alert.id, false);
    const doc = fake.store.get(`alerts/${alert.id}`)!;
    assert.equal(doc.status, "closed");
    assert.equal(doc.closedBy, "sender");
    assert.ok(doc.closedAt);
    assert.equal(doc.lat, undefined);
    assert.equal(doc.locationAt, undefined);
    assert.equal([...fake.store.keys()].filter((k) => k.startsWith(`alerts/${alert.id}/locations/`)).length, 0);
    assert.deepEqual(await repo.openAlertIdsFrom("ana", 0), []);
  });
  it("histórico da remetente com a avaliação do atendimento, sem anonimizados (issue #185)", async () => {
    const repo = new FirestoreAlertRepository(fake.asFirestore());
    await repo.createIfAbsent(alert);
    await repo.createIfAbsent({ ...alert, id: "pedido-0001_bia", toType: "contact", toUid: "bia" });
    await repo.closeBySender(alert.id, false);
    fake.store.set(`alerts/${alert.id}/ratings/sender`, { rating: 4, comment: "Me ajudaram.", createdAt: 1 });
    fake.store.set("alerts/velho_loja", { fromUid: "ana", anonymized: true, status: "closed" });
    const sent = (await repo.sentAlerts("ana")).sort((a, b) => a.id.localeCompare(b.id));
    assert.deepEqual(
      sent.map((a) => [a.id, a.toType, a.status, a.closedBySender, a.rating]),
      [
        ["pedido-0001_bia", "contact", "open", false, null],
        [alert.id, "company", "closed", true, { rating: 4, comment: "Me ajudaram." }],
      ],
    );
    assert.equal(sent[1]?.createdAtMs, NOW);
    assert.deepEqual(await repo.sentAlerts("bia"), []);
  });
  it("última localização", async () => {
    const repo = new FirestoreLastLocationRepository(fake.asFirestore());
    assert.equal(await repo.last("ana"), null);
    await repo.save("ana", fix());
    assert.deepEqual(await repo.last("ana"), fix());
  });
  it("aparelhos e registro de envio", async () => {
    const repo = new FirestoreDeviceRepository(fake.asFirestore());
    await repo.upsert("ana", { deviceId: "d1", platform: "android", token: "t1" });
    await repo.upsert("ana", { deviceId: "d2", platform: "ios", token: "t2" });
    await repo.removeToken("ana", "t2");
    assert.deepEqual(await repo.list("ana"), [{ deviceId: "d1", platform: "android", token: "t1" }]);
    await repo.remove("ana", "d1");
    assert.deepEqual(await repo.list("ana"), []);
    await new FirestoreNotificationLog(fake.asFirestore()).record({ alertId: alert.id, toUid: "loja", sent: 1, failed: 0, invalidated: 0 });
    assert.equal([...fake.store.keys()].filter((k) => k.startsWith("notifications/")).length, 1);
  });
});

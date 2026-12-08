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
    assert.deepEqual(await repo.openAlertIdsFrom("ana", NOW - 1000), [alert.id, "pedido-0001_bia"]);
    await repo.appendLocations(alert.id, [fix({ recordedAt: NOW - 2000 }), fix({ lat: -9.6 })]);
    assert.equal([...fake.store.keys()].filter((k) => k.startsWith(`alerts/${alert.id}/locations/`)).length, 2);
    assert.equal(fake.store.get(`alerts/${alert.id}`)?.lat, -9.6);
    await assert.rejects(new FirestoreAlertRepository({ doc: () => ({ create: async () => { throw new Error("rede"); } }) } as never).createIfAbsent(alert));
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

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { ClearHistory } from "../../../src/modules/account/clearHistory.js";
import { DeleteAccount } from "../../../src/modules/account/deleteAccount.js";
import { FirestorePersonalDataStore } from "../../../src/modules/account/infra/firestorePersonalDataStore.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { DAY, NOW } from "../../support/fakes.js";

const ts = (ms: number) => Timestamp.fromMillis(ms);

let fake: FakeFirestore;
let deletedLogins: string[];

/** Ana enviou um alerta novo (sem fromUid, issue #149) e um antigo (com fromUid); Bia também enviou um. */
beforeEach(() => {
  fake = new FakeFirestore(() => NOW);
  deletedLogins = [];
  fake.store.set("users/ana", { name: "Ana Souza", role: "user" });
  fake.store.set("users/ana/contacts/bia", { contactName: "Bia", inviteCode: "ABCDEFGH" });
  fake.store.set("users/ana/devices/d1", { platform: "android", token: "t1" });
  fake.store.set("users/ana/private/location", { lat: -9.5, lng: -35.7, updatedAt: ts(NOW) });
  // E-mail de recuperação e link de redefinição pendente (issue #154).
  fake.store.set("users/ana/private/recovery", { email: "ana.souza@gmail.com", updatedAt: ts(NOW) });
  fake.store.set("users/ana/private/passwordReset", { secretHash: "ab", expiresAt: ts(NOW + 60_000) });
  fake.store.set("researcherRequests/ana", { name: "Ana" });
  fake.store.set("invites/ABCDEFGH", { fromUid: "ana", fromName: "Ana Souza", expiresAt: ts(NOW + DAY) });
  fake.store.set("invites/JKLMNPQR", { fromUid: "bia", fromName: "Bia", expiresAt: ts(NOW + DAY) });
  fake.store.set("alerts/k1_loja", { toType: "company", toUid: "loja", lat: -9.5, lng: -35.7, status: "open", createdAt: ts(NOW - 60_000) });
  fake.store.set("alerts/k1_loja/locations/l1", { lat: -9.5, lng: -35.7 });
  fake.store.set("alertSenders/k1_loja", { fromUid: "ana", toType: "company", createdAt: ts(NOW - 60_000) });
  fake.store.set("alerts/k0_bia", { fromUid: "ana", fromName: "Ana Souza", toType: "contact", toUid: "bia", status: "closed", createdAt: ts(NOW - DAY), closedAt: ts(NOW - DAY + 600_000) });
  fake.store.set("alerts/k9_loja", { toType: "company", toUid: "loja", status: "open", createdAt: ts(NOW - 60_000) });
  fake.store.set("alertSenders/k9_loja", { fromUid: "bia", toType: "company", createdAt: ts(NOW - 60_000) });
});

const store = () => new FirestorePersonalDataStore(fake.asFirestore());
const clear = () => new ClearHistory(store());
const remove = () =>
  new DeleteAccount(store(), clear(), { deleteUser: async (uid) => void deletedLogins.push(uid) });

describe("Limpar meu histórico (issue #147)", () => {
  it("tira o comentário da avaliação do atendimento e mantém a nota (issue #185)", async () => {
    fake.store.set("alerts/k1_loja/ratings/sender", { rating: 4, comment: "Fui acolhida pela Joana.", createdAt: ts(NOW) });
    fake.store.set("alerts/k9_loja/ratings/sender", { rating: 2, comment: "De outra pessoa.", createdAt: ts(NOW) });
    await clear().execute("ana");
    const mine = fake.store.get("alerts/k1_loja/ratings/sender")!;
    assert.equal(mine.rating, 4);
    assert.equal("comment" in mine, false);
    assert.equal(fake.store.get("alerts/k9_loja/ratings/sender")?.comment, "De outra pessoa.");
    fake.store.set("alerts/k2_loja", { toType: "company", toUid: "loja", status: "closed", createdAt: ts(NOW - 60_000) });
    fake.store.set("alertSenders/k2_loja", { fromUid: "ana", toType: "company", createdAt: ts(NOW - 60_000) });
    fake.store.set("alerts/k2_loja/ratings/sender", { rating: 5, comment: "Obrigada.", createdAt: ts(NOW) });
    await remove().execute("ana");
    assert.deepEqual(Object.keys(fake.store.get("alerts/k2_loja/ratings/sender")!).sort(), ["createdAt", "rating"], "excluir a conta também tira");
  });
  it("anonimiza na hora os alertas que ela enviou, novos e antigos, e apaga a última localização", async () => {
    assert.deepEqual(await clear().execute("ana"), { alertsAnonymized: 2 });
    for (const id of ["k1_loja", "k0_bia"]) {
      const doc = fake.store.get(`alerts/${id}`)!;
      assert.equal(doc.anonymized, true);
      assert.equal(doc.fromUid, undefined);
      assert.equal(doc.fromName, undefined);
      assert.equal(doc.lat, undefined);
      assert.equal(fake.store.has(`alertSenders/${id}`), false);
    }
    assert.equal(fake.store.has("alerts/k1_loja/locations/l1"), false);
    assert.equal(fake.store.has("users/ana/private/location"), false);
    assert.equal(fake.store.get("alerts/k9_loja")?.status, "open", "alerta de outra pessoa fica intacto");
    assert.equal(fake.store.has("alertSenders/k9_loja"), true);
    assert.equal(fake.store.has("users/ana"), true, "a conta continua");
    assert.deepEqual(await clear().execute("ana"), { alertsAnonymized: 0 }, "repetir não refaz nada");
  });
});

describe("Excluir conta (issue #147)", () => {
  it("apaga contatos, convites, aparelhos, perfil e login, e anonimiza os alertas", async () => {
    const r = await remove().execute("ana");
    assert.deepEqual(r, { alertsAnonymized: 2, contactsDeleted: 1, invitesDeleted: 1, devicesDeleted: 1 });
    const left = [...fake.store.keys()].filter((k) => k.includes("ana"));
    assert.deepEqual(left, [], `sobrou: ${left.join(", ")}`);
    assert.equal(fake.store.has("invites/JKLMNPQR"), true);
    assert.deepEqual(deletedLogins, ["ana"]);
    const remaining = JSON.stringify([...fake.store.values()]);
    assert.doesNotMatch(remaining, /Ana/, "nenhum dado com o nome dela");
    assert.doesNotMatch(remaining, /ana\.souza@/, "nem o e-mail de recuperação");
  });
  it("o login só é apagado depois dos dados: se algo falhar, ela pode tentar de novo", async () => {
    const failingStore = Object.assign(Object.create(store()) as FirestorePersonalDataStore, {
      deleteDevices: async (): Promise<number> => {
        throw new Error("rede");
      },
    });
    const failing = new DeleteAccount(failingStore, clear(), { deleteUser: async (uid) => void deletedLogins.push(uid) });
    await assert.rejects(failing.execute("ana"));
    assert.deepEqual(deletedLogins, []);
    assert.equal(fake.store.has("users/ana"), true);
  });
});

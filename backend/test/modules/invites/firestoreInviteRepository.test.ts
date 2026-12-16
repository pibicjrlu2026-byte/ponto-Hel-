import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { HmacIdentityFingerprint } from "../../../src/modules/authentication/identityFingerprint.js";
import { newAdminInvite } from "../../../src/modules/userAdmin/adminInvite.js";
import { FirestoreInviteRepository } from "../../../src/modules/invites/infra/firestoreInviteRepository.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";

const NOW = 1_800_000_000_000;
const CPF = "52998224725";

describe("resgate de convites concorrente", () => {
  it("consome um convite admin uma vez sob requisições simultâneas", async () => {
    const db = new FakeFirestore(() => NOW);
    const fingerprint = new HmacIdentityFingerprint("test-key").forDocument(CPF);
    const issued = newAdminInvite(CPF, NOW, fingerprint);
    db.store.set(`adminInvitations/${issued.stored.id}`, { ...issued.stored, state: "issued", expiresAt: Timestamp.fromMillis(issued.stored.expiresAt), issuedBy: "admin-1" });
    db.store.set("users/first", { name: "Ana", role: "user", identityFingerprint: fingerprint });
    db.store.set("users/second", { name: "Bia", role: "user", identityFingerprint: fingerprint });
    const repository = new FirestoreInviteRepository(db.asFirestore());
    const results = await Promise.all([
      repository.redeem({ uid: "first", code: issued.code, kind: "admin", at: NOW }),
      repository.redeem({ uid: "second", code: issued.code, kind: "admin", at: NOW }),
    ]);
    assert.deepEqual(results.sort(), ["granted", "invalid"]);
    assert.equal(Number(db.store.has("admins/first")) + Number(db.store.has("admins/second")), 1);
  });

  it("repete o mesmo resgate com resultado idempotente", async () => {
    const db = new FakeFirestore(() => NOW);
    const fingerprint = new HmacIdentityFingerprint("test-key").forDocument(CPF);
    const issued = newAdminInvite(CPF, NOW, fingerprint);
    db.store.set(`adminInvitations/${issued.stored.id}`, { ...issued.stored, expiresAt: Timestamp.fromMillis(issued.stored.expiresAt), issuedBy: "admin-1" });
    db.store.set("users/first", { name: "Ana", role: "user", identityFingerprint: fingerprint });
    const repository = new FirestoreInviteRepository(db.asFirestore());
    assert.equal(await repository.redeem({ uid: "first", code: issued.code, kind: "admin", at: NOW }), "granted");
    assert.equal(await repository.redeem({ uid: "first", code: issued.code, kind: "admin", at: NOW }), "already");
  });

  it("pesquisadora que usa o convite de administração fica só como administração", async () => {
    const db = new FakeFirestore(() => NOW);
    const fingerprint = new HmacIdentityFingerprint("test-key").forDocument(CPF);
    const issued = newAdminInvite(CPF, NOW, fingerprint);
    db.store.set(`adminInvitations/${issued.stored.id}`, { ...issued.stored, expiresAt: Timestamp.fromMillis(issued.stored.expiresAt), issuedBy: "admin-1" });
    db.store.set("users/first", { name: "Ana", role: "user", identityFingerprint: fingerprint });
    db.store.set("researchers/first", { name: "Ana", grantedBy: "code" });
    assert.equal(await new FirestoreInviteRepository(db.asFirestore()).redeem({ uid: "first", code: issued.code, kind: "admin", at: NOW }), "granted");
    assert.equal(db.store.has("admins/first"), true);
    assert.equal(db.store.has("researchers/first"), false);
  });
});

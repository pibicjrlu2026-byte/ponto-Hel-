import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { newAdminInvite } from "../../../src/modules/userAdmin/adminInvite.js";
import { FirestoreUserAdminStore } from "../../../src/modules/userAdmin/infra/firestoreUserAdminStore.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";

const NOW = 1_800_000_000_000;

describe("decisão de pedido de pesquisadora no Firestore", () => {
  it("aplica papel e acessos privilegiados em conjunto, sem permitir perfil de empresa com privilégios", async () => {
    const db = new FakeFirestore(() => NOW);
    db.store.set("users/ana", { name: "Ana", role: "user" });
    db.store.set("researchers/ana", { name: "Ana", grantedBy: "admin", createdAt: Timestamp.fromMillis(NOW) });
    const store = new FirestoreUserAdminStore(db.asFirestore());

    assert.equal(await store.updateAccess("ana", { role: "company" }, "admin", NOW), "invalid");
    assert.equal(db.store.get("users/ana")?.role, "user");
    assert.equal(db.store.has("researchers/ana"), true);

    assert.equal(await store.updateAccess("ana", { role: "company", researcher: false }, "admin", NOW), "updated");
    assert.equal(db.store.get("users/ana")?.role, "company");
    assert.equal(db.store.has("researchers/ana"), false);
  });

  describe("convite de administração no Firestore", () => {
    it("armazena apenas hashes, emissor e validade; nunca código nem CPF em texto", async () => {
      const db = new FakeFirestore(() => NOW);
      const issued = newAdminInvite("52998224725", NOW);

      await new FirestoreUserAdminStore(db.asFirestore()).createAdminInvite(issued.stored, "admin-1", NOW);

      const stored = db.store.get(`adminInvitations/${issued.stored.id}`)!;
      assert.equal(stored.hash, issued.stored.hash);
      assert.equal(stored.documentHash, issued.stored.documentHash);
      assert.equal(stored.issuedBy, "admin-1");
      assert.equal((stored.expiresAt as Timestamp).toMillis(), issued.stored.expiresAt);
      assert.equal(JSON.stringify(stored).includes(issued.code), false);
      assert.equal(JSON.stringify(stored).includes("52998224725"), false);
    });
  });

  it("concede acesso e apaga o pedido atomicamente após confirmar que o perfil é pessoal", async () => {
    const db = new FakeFirestore(() => NOW);
    db.store.set("users/ana", { name: "Ana", role: "user" });
    db.store.set("researcherRequests/ana", { name: "Nome não confiável", createdAt: NOW });

    const result = await new FirestoreUserAdminStore(db.asFirestore()).resolveResearcherRequest("ana", "grant", "admin", NOW);

    assert.equal(result, "granted");
    assert.deepEqual(db.store.get("researchers/ana"), {
      name: "Ana",
      grantedBy: "admin",
      createdAt: Timestamp.fromMillis(NOW),
    });
    assert.equal(db.store.has("researcherRequests/ana"), false);
  });

  it("recusa conta de empresa e mantém o pedido intacto", async () => {
    const db = new FakeFirestore(() => NOW);
    db.store.set("users/loja", { name: "Loja", role: "company" });
    db.store.set("researcherRequests/loja", { name: "Loja" });

    const result = await new FirestoreUserAdminStore(db.asFirestore()).resolveResearcherRequest("loja", "grant", "admin", NOW);

    assert.equal(result, "not_personal_account");
    assert.equal(db.store.has("researchers/loja"), false);
    assert.equal(db.store.has("researcherRequests/loja"), true);
  });
});

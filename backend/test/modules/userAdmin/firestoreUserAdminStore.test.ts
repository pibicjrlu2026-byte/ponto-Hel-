import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { newResearcherCode } from "../../../src/modules/fieldwork/researcherCode.js";
import { newAdminInvite } from "../../../src/modules/userAdmin/adminInvite.js";
import { FirestoreUserAdminStore } from "../../../src/modules/userAdmin/infra/firestoreUserAdminStore.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";

const NOW = 1_800_000_000_000;

describe("decisão de pedido de pesquisadora no Firestore", () => {
  it("emissão de convite é atômica e reproduz a resposta para a mesma chave", async () => {
    const db = new FakeFirestore(() => NOW);
    const store = new FirestoreUserAdminStore(db.asFirestore(), "test-encryption-key");
    const first = newResearcherCode(NOW);
    const retry = newResearcherCode(NOW);
    const request = { keyId: "key-hash", requestFingerprint: "request-hash" };
    const results = await Promise.all([
      store.issueResearcherCodeIdempotently(first.stored, "admin", NOW, first.code, request),
      store.issueResearcherCodeIdempotently(retry.stored, "admin", NOW, retry.code, request),
    ]);
    assert.deepEqual(results.map((result) => result.status).sort(), ["created", "replayed"]);
    const [left, right] = results as Exclude<(typeof results)[number], { status: "conflict" }>[];
    assert.equal(left!.id, right!.id);
    assert.equal(left!.code, right!.code);
    assert.equal([...db.store.keys()].filter((path) => path.startsWith("researcherCodes/")).length, 1);
    assert.equal((await store.issueResearcherCodeIdempotently(retry.stored, "admin", NOW, retry.code, { ...request, requestFingerprint: "different" })).status, "conflict");
  });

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

  it("não permite acessos simultâneos de admin e pesquisadora, mas permite trocar de um para o outro", async () => {
    const db = new FakeFirestore(() => NOW);
    db.store.set("users/ana", { name: "Ana", role: "user" });
    db.store.set("admins/ana", { grantedBy: "root" });
    const store = new FirestoreUserAdminStore(db.asFirestore());

    assert.equal(await store.updateAccess("ana", { researcher: true }, "admin", NOW), "invalid");
    assert.equal(db.store.has("researchers/ana"), false);
    assert.equal(await store.updateAccess("ana", { admin: false, researcher: true }, "admin", NOW), "updated");
    assert.equal(db.store.has("admins/ana"), false);
    assert.equal(db.store.has("researchers/ana"), true);

    assert.equal(await store.updateAccess("ana", { admin: true }, "admin", NOW), "updated");
    assert.equal(db.store.has("admins/ana"), true);
    assert.equal(db.store.has("researchers/ana"), false, "quem vira administração deixa de ser pesquisadora");
  });

  it("conta antiga com os dois acessos fica só com a administração na próxima alteração", async () => {
    const db = new FakeFirestore(() => NOW);
    db.store.set("users/ana", { name: "Ana", role: "user" });
    db.store.set("admins/ana", { grantedBy: "root" });
    db.store.set("researchers/ana", { name: "Ana", grantedBy: "code" });

    assert.equal(await new FirestoreUserAdminStore(db.asFirestore()).updateAccess("ana", { name: "Ana Lima" }, "admin", NOW), "updated");
    assert.equal(db.store.has("admins/ana"), true);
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

    it("lista somente metadados dos códigos e cancela um código ainda emitido atomicamente", async () => {
      const db = new FakeFirestore(() => NOW);
      const invite = newAdminInvite("52998224725", NOW);
      const researcher = newResearcherCode(NOW);
      await new FirestoreUserAdminStore(db.asFirestore()).createAdminInvite(invite.stored, "admin-1", NOW);
      await new FirestoreUserAdminStore(db.asFirestore()).createResearcherCode(researcher.stored, "admin-1", NOW);
      const store = new FirestoreUserAdminStore(db.asFirestore());

      const codes = await store.accessCodes();
      assert.deepEqual(codes.map(({ type }) => type), ["researcher", "admin"]);
      assert.equal(JSON.stringify(codes).includes(invite.code), false);
      assert.equal(JSON.stringify(codes).includes(invite.stored.documentHash), false);
      assert.equal(JSON.stringify(codes).includes(invite.stored.hash), false);

      assert.equal(await store.revokeAccessCode("researcher", researcher.stored.id, "admin-1", NOW), "revoked");
      assert.equal(db.store.get(`researcherCodes/${researcher.stored.id}`)?.state, "revoked");
      assert.equal(await store.revokeAccessCode("researcher", researcher.stored.id, "admin-1", NOW), "inactive");
      assert.equal(await store.revokeAccessCode("admin", "f".repeat(64), "admin-1", NOW), "not_found");
    });

  it("expõe quem resgatou o código para a administração", async () => {
    const db = new FakeFirestore(() => NOW);
    const researcher = newResearcherCode(NOW);
    await new FirestoreUserAdminStore(db.asFirestore()).createResearcherCode(researcher.stored, "admin-1", NOW);
    db.store.set("users/redeemed", { name: "Bia", role: "user" });
    const path = `researcherCodes/${researcher.stored.id}`;
    db.store.set(path, {
      ...db.store.get(path),
      state: "redeemed",
      usedBy: "redeemed",
      usedAt: Timestamp.fromMillis(NOW + 1),
    });

    const code = (await new FirestoreUserAdminStore(db.asFirestore()).accessCodes()).at(0)!;
    assert.equal(code.redeemedBy, "redeemed");
    assert.equal(code.redeemedByName, "Bia");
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

  it("não aprova pedido de pesquisadora para quem já é admin", async () => {
    const db = new FakeFirestore(() => NOW);
    db.store.set("users/ana", { name: "Ana", role: "user" });
    db.store.set("admins/ana", { grantedBy: "root" });
    db.store.set("researcherRequests/ana", { name: "Ana" });

    const result = await new FirestoreUserAdminStore(db.asFirestore()).resolveResearcherRequest("ana", "grant", "admin", NOW);

    assert.equal(result, "not_personal_account");
    assert.equal(db.store.has("researchers/ana"), false);
    assert.equal(db.store.has("researcherRequests/ana"), true);
  });
});

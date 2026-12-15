import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { FirestoreAccountRegistrationStore, FirestoreCompanyDocumentStore } from "../../../src/modules/accountRegistration/infra/firestoreAccountRegistrationStore.js";
import { RegistrationRejectedError } from "../../../src/modules/accountRegistration/registrationError.js";
import { adminInviteId, newAdminInvite } from "../../../src/modules/userAdmin/adminInvite.js";
import { hashResearcherCode, researcherCodeId } from "../../../src/modules/fieldwork/researcherCode.js";
import type { NewAccount } from "../../../src/modules/accountRegistration/ports.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";

const CODE = "PH222222";
const NOW = 1_800_000_000_000;
const CPF = "52998224725";
const OTHER_CPF = "11144477735";
const account = (uid: string, accessCode: NewAccount["accessCode"] = null, document = CPF) => ({
  uid,
  name: "Ana",
  role: "user" as const,
  document,
  documentKind: "cpf" as const,
  identityFingerprint: "test-document-fingerprint",
  accessCode,
  at: NOW,
});

describe("cadastro no Firestore", () => {
  it("cria perfil e consome o código de pesquisadora na mesma transação", async () => {
    const db = new FakeFirestore(() => NOW);
    const id = researcherCodeId(CODE);
    db.store.set(`researcherCodes/${id}`, {
      salt: "test-salt",
      hash: hashResearcherCode("test-salt", CODE),
      state: "issued",
      expiresAt: Timestamp.fromMillis(NOW + 1_000),
    });

    await new FirestoreAccountRegistrationStore(db.asFirestore()).register(account("ana", { kind: "researcher", code: CODE }));

    assert.equal(db.store.get("users/ana")?.role, "user");
    assert.equal(db.store.get("researchers/ana")?.grantedBy, "code");
    assert.equal(db.store.get(`researcherCodes/${id}`)?.state, "redeemed");
    assert.equal(db.store.get(`researcherCodes/${id}`)?.usedBy, "ana");
    assert.equal(db.store.get(`researcherCodes/${id}`)?.usedByName, "Ana");
  });

  it("armazena CNPJ no registro único do estabelecimento", async () => {
    const db = new FakeFirestore(() => NOW);
    await new FirestoreAccountRegistrationStore(db.asFirestore()).register({
      ...account("shop"),
      role: "company",
      document: "11222333000181",
      documentKind: "cnpj",
    });

    assert.equal(db.store.get("points/shop")?.cnpj, "11222333000181");
    assert.equal(db.store.has("companies/shop"), false);
  });

  it("mantém o CNPJ cadastrado e os outros dados sem permitir troca ou remoção", async () => {
    const db = new FakeFirestore(() => NOW);
    db.store.set("points/shop", { name: "Padaria", status: "pending", cnpj: "11222333000181" });
    const documents = new FirestoreCompanyDocumentStore(db.asFirestore());

    await documents.set("shop", "11222333000181");
    assert.equal(await documents.set("shop", "11444777000161"), "locked");
    assert.equal(await documents.set("shop", null), "locked");
    assert.deepEqual(db.store.get("points/shop"), { name: "Padaria", status: "pending", cnpj: "11222333000181" });
  });

  it("não grava perfil nem consome o código quando ele é inválido", async () => {
    const db = new FakeFirestore(() => NOW);
    const id = researcherCodeId(CODE);
    db.store.set(`researcherCodes/${id}`, {
      salt: "test-salt",
      hash: hashResearcherCode("test-salt", CODE),
      state: "issued",
      expiresAt: Timestamp.fromMillis(NOW - 1),
    });

    await assert.rejects(
      new FirestoreAccountRegistrationStore(db.asFirestore()).register(account("ana", { kind: "researcher", code: CODE })),
      (error) => error instanceof RegistrationRejectedError && error.reason === "invalid_researcher_code",
    );
    assert.equal(db.store.has("users/ana"), false);
    assert.equal(db.store.get(`researcherCodes/${id}`)?.state, "issued");
  });

  it("cria a conta admin e consome o convite vinculado ao CPF na mesma transação", async () => {
    const db = new FakeFirestore(() => NOW);
    const issued = newAdminInvite(CPF, NOW);
    db.store.set(`adminInvitations/${issued.stored.id}`, {
      ...issued.stored,
      expiresAt: Timestamp.fromMillis(issued.stored.expiresAt),
      issuedBy: "admin-1",
    });

    await new FirestoreAccountRegistrationStore(db.asFirestore()).register(account("new-admin", { kind: "admin", code: issued.code }));

    assert.equal(db.store.get("users/new-admin")?.role, "user");
    assert.equal(db.store.get("admins/new-admin")?.grantedBy, "admin-1");
    assert.equal(db.store.get(`adminInvitations/${adminInviteId(issued.code)}`)?.state, "redeemed");
    assert.equal(db.store.get(`adminInvitations/${adminInviteId(issued.code)}`)?.redeemedBy, "new-admin");
    assert.equal(db.store.get(`adminInvitations/${adminInviteId(issued.code)}`)?.redeemedByName, "Ana");
    await assert.rejects(
      new FirestoreAccountRegistrationStore(db.asFirestore()).register(account("second-admin", { kind: "admin", code: issued.code })),
      (error) => error instanceof RegistrationRejectedError && error.reason === "invalid_admin_invite",
    );
    assert.equal(db.store.has("users/second-admin"), false);
  });

  it("não cria conta nem consome o convite com CPF diferente ou conta já existente", async () => {
    const db = new FakeFirestore(() => NOW);
    const issued = newAdminInvite(CPF, NOW);
    const invitePath = `adminInvitations/${issued.stored.id}`;
    db.store.set(invitePath, { ...issued.stored, expiresAt: Timestamp.fromMillis(issued.stored.expiresAt), issuedBy: "admin-1" });

    await assert.rejects(
      new FirestoreAccountRegistrationStore(db.asFirestore()).register(account("wrong-person", { kind: "admin", code: issued.code }, OTHER_CPF)),
      (error) => error instanceof RegistrationRejectedError && error.reason === "invalid_admin_invite",
    );
    assert.equal(db.store.has("users/wrong-person"), false);
    assert.equal(db.store.get(invitePath)?.state, "issued");

    db.store.set("users/existing", { name: "Ana", role: "user" });
    await assert.rejects(
      new FirestoreAccountRegistrationStore(db.asFirestore()).register(account("existing", { kind: "admin", code: issued.code })),
      (error) => error instanceof RegistrationRejectedError && error.reason === "account_conflict",
    );
    assert.equal(db.store.has("admins/existing"), false);
    assert.equal(db.store.get(invitePath)?.state, "issued");
  });

  it("não concede admin a um perfil que já tem acesso de pesquisadora", async () => {
    const db = new FakeFirestore(() => NOW);
    const issued = newAdminInvite(CPF, NOW);
    const invitePath = `adminInvitations/${issued.stored.id}`;
    db.store.set(invitePath, { ...issued.stored, expiresAt: Timestamp.fromMillis(issued.stored.expiresAt), issuedBy: "admin-1" });
    db.store.set("researchers/new-admin", { name: "Ana" });

    await assert.rejects(
      new FirestoreAccountRegistrationStore(db.asFirestore()).register(account("new-admin", { kind: "admin", code: issued.code })),
      (error) => error instanceof RegistrationRejectedError && error.reason === "invalid_admin_invite",
    );
    assert.equal(db.store.has("admins/new-admin"), false);
    assert.equal(db.store.get(invitePath)?.state, "issued");
  });
});

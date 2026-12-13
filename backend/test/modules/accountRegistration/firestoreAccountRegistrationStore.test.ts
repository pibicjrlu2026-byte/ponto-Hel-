import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { FirestoreAccountRegistrationStore } from "../../../src/modules/accountRegistration/infra/firestoreAccountRegistrationStore.js";
import { RegistrationRejectedError } from "../../../src/modules/accountRegistration/registrationError.js";
import { hashResearcherCode, researcherCodeId } from "../../../src/modules/fieldwork/researcherCode.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";

const CODE = "PH-7K2M-9QXA";
const NOW = 1_800_000_000_000;
const account = (uid: string, researcherCode: string | null) => ({
  uid,
  name: "Ana",
  role: "user" as const,
  document: "52998224725",
  documentKind: "cpf" as const,
  researcherCode,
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

    await new FirestoreAccountRegistrationStore(db.asFirestore()).register(account("ana", CODE));

    assert.equal(db.store.get("users/ana")?.role, "user");
    assert.equal(db.store.get("researchers/ana")?.grantedBy, "code");
    assert.equal(db.store.get(`researcherCodes/${id}`)?.state, "redeemed");
    assert.equal(db.store.get(`researcherCodes/${id}`)?.usedBy, "ana");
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
      new FirestoreAccountRegistrationStore(db.asFirestore()).register(account("ana", CODE)),
      (error) => error instanceof RegistrationRejectedError && error.reason === "invalid_researcher_code",
    );
    assert.equal(db.store.has("users/ana"), false);
    assert.equal(db.store.get(`researcherCodes/${id}`)?.state, "issued");
  });
});

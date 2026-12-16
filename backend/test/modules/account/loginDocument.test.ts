import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { FirestoreLoginDocumentStore } from "../../../src/modules/account/infra/firestoreLoginDocumentStore.js";
import { ManageLoginDocument } from "../../../src/modules/account/loginDocument.js";
import { loginIdFromDocument } from "../../../src/modules/authentication/documentId.js";
import { HttpError } from "../../../src/shared/http/httpError.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { NOW } from "../../support/fakes.js";

const CPF = "52998224725";
const CNPJ = "11222333000181";
const status = (n: number) => (e: unknown) => e instanceof HttpError && e.status === n;

describe("documento do login", () => {
  let fake: FakeFirestore;
  let companies: [string, string | null][];
  let docs: ManageLoginDocument;
  beforeEach(() => {
    fake = new FakeFirestore(() => NOW);
    companies = [];
    docs = new ManageLoginDocument(
      new FirestoreLoginDocumentStore(fake.asFirestore(), "chave"),
      { get: async (uid) => ({ uid, name: "x", role: uid === "loja" ? "company" : "user" }), contactsOf: async () => [] },
      { set: async (uid, cnpj) => void companies.push([uid, cnpj]) },
      { isAdmin: async (uid) => uid === "adm" },
    );
  });

  it("a pessoa vê o CPF completo; a administração, só o meio; o banco, cifrado", async () => {
    const login = loginIdFromDocument(CPF);
    assert.deepEqual(await docs.own("ana", login), { kind: "cpf", document: null });
    await docs.remember("ana", login, "529.982.247-25");
    assert.deepEqual(await docs.own("ana", login), { kind: "cpf", document: CPF });
    assert.deepEqual(await docs.forAdmin("adm", "ana"), { kind: "cpf", document: "•••.982.247-••" });
    assert.ok(!JSON.stringify([...fake.store]).includes(CPF));
    assert.deepEqual(companies, []);
  });

  it("recusa documento de outra conta e quem não é da administração", async () => {
    await assert.rejects(docs.remember("ana", loginIdFromDocument(CPF), "11144477735"), status(403));
    await assert.rejects(docs.remember("ana", loginIdFromDocument(CPF), "123"), status(422));
    await assert.rejects(docs.forAdmin("pesquisadora", "ana"), status(403));
    await assert.rejects(docs.forAdmin("adm", "../x"), status(422));
    assert.deepEqual(await docs.forAdmin("adm", "ninguem"), { kind: null, document: null });
  });

  it("o CNPJ do login vira o CNPJ do ponto", async () => {
    await docs.remember("loja", loginIdFromDocument(CNPJ), CNPJ);
    assert.deepEqual(companies, [["loja", CNPJ]]);
    assert.deepEqual(await docs.forAdmin("adm", "loja"), { kind: "cnpj", document: CNPJ });
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Profile, ProfileRepository } from "../../../src/modules/account/ports.js";
import { loginIdFromDocument } from "../../../src/modules/authentication/documentId.js";
import { UpdateCompanyDocument, CompanyDocumentRejectedError } from "../../../src/modules/accountRegistration/updateCompanyDocument.js";
import type { CompanyDocumentStore } from "../../../src/modules/accountRegistration/ports.js";

const LOGIN = loginIdFromDocument("11222333000181");

function setup(role: Profile["role"] = "company") {
  const saved: (string | null)[] = [];
  const profiles: ProfileRepository = { get: async (uid) => ({ uid, name: "Loja", role }), contactsOf: async () => [] };
  const documents: CompanyDocumentStore = { set: async (_uid, cnpj) => void saved.push(cnpj) };
  return { saved, use: new UpdateCompanyDocument(profiles, documents) };
}

describe("atualização de documento da empresa", () => {
  it("grava apenas CNPJ válido ou remove o valor", async () => {
    const t = setup();
    assert.deepEqual(await t.use.execute("shop-1", LOGIN, "11.222.333/0001-81"), { updated: true });
    await t.use.execute("shop-1", LOGIN, null);
    assert.deepEqual(t.saved, ["11222333000181", null]);
  });

  it("recusa CNPJ inválido e conta que não seja empresa", async () => {
    await assert.rejects(setup().use.execute("shop-1", LOGIN, "11222333000180"), (e) => e instanceof CompanyDocumentRejectedError && e.reason === "invalid_cnpj");
    await assert.rejects(setup("user").use.execute("user-1", LOGIN, null), (e) => e instanceof CompanyDocumentRejectedError && e.reason === "not_company");
  });

  it("recusa um CNPJ diferente do documento do login", async () => {
    const t = setup();
    await assert.rejects(t.use.execute("shop-1", loginIdFromDocument("52998224725"), "11222333000181"), (e) => e instanceof CompanyDocumentRejectedError && e.reason === "login_mismatch");
    assert.deepEqual(t.saved, []);
  });
});

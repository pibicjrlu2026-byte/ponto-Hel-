import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cnpjToMergeFromLegacyCompany } from "../../../src/modules/points/mergeLegacyCompanyDocument.js";

describe("migração de CNPJ para o registro unificado", () => {
  it("copia CNPJ válido e é idempotente", () => {
    assert.equal(cnpjToMergeFromLegacyCompany({ cnpj: "11.222.333/0001-81" }, {}), "11222333000181");
    assert.equal(
      cnpjToMergeFromLegacyCompany({ cnpj: "11222333000181" }, { cnpj: "11222333000181", name: "Loja" }),
      null,
    );
  });

  it("interrompe a migração diante de documento inválido ou conflitante", () => {
    assert.throws(() => cnpjToMergeFromLegacyCompany({ cnpj: "11222333000180" }, {}), /invalid CNPJ/);
    assert.throws(
      () => cnpjToMergeFromLegacyCompany({ cnpj: "11222333000181" }, { cnpj: "11444777000161" }),
      /conflicting CNPJ/,
    );
  });
});

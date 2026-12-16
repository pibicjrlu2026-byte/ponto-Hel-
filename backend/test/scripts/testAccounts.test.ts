import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isValidCnpj } from "../../src/modules/authentication/documentId.js";
import { parseSchedule, toApprovedPoint, visibleOnMap } from "../../src/modules/points/point.js";
import { TEST_ACCOUNTS, testAccountPoint } from "../../scripts/testAccounts.js";

describe("contas de teste", () => {
  const ctx = { territory: "maceio-parte-alta", protocolVersion: 3, now: 1_800_000_000_000, timestamp: (ms: number) => ms };
  it("têm CNPJ válido e sem repetição, horário no formato e aparecem no mapa avisando que são teste", () => {
    assert.equal(new Set(TEST_ACCOUNTS.map((a) => a.cnpj)).size, TEST_ACCOUNTS.length);
    for (const a of TEST_ACCOUNTS) {
      assert.ok(isValidCnpj(a.cnpj), a.name);
      assert.ok(parseSchedule(a.schedule) && a.hours.length <= 80, a.name);
      const point = toApprovedPoint("uid", testAccountPoint(a, ctx))!;
      assert.equal(visibleOnMap([point], ctx.now).length, 1);
      assert.match(point.activity ?? "", /cadastro de teste$/);
    }
  });
});

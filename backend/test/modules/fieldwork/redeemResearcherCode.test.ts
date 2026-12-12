import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RedeemResearcherCode, type ResearcherCodeStore } from "../../../src/modules/fieldwork/redeemResearcherCode.js";
import { hashResearcherCode, researcherCodeMatches } from "../../../src/modules/fieldwork/researcherCode.js";
import type { Profile, ProfileRepository } from "../../../src/modules/account/ports.js";

const SALT = "sal";
const CODE = "PH-7K2M-9QXA";

function setup(role: Profile["role"] = "user", active = true) {
  const granted: string[] = [];
  const researchers = new Set<string>();
  const codes: ResearcherCodeStore = {
    current: async () => ({ salt: SALT, hash: hashResearcherCode(SALT, CODE), active }),
    isResearcher: async (uid) => researchers.has(uid),
    grant: async (uid) => {
      granted.push(uid);
      researchers.add(uid);
    },
  };
  const profiles: ProfileRepository = { get: async (uid) => ({ uid, name: "Ana", role }), contactsOf: async () => [] };
  return { granted, use: new RedeemResearcherCode(codes, profiles, { now: () => 0 }) };
}

describe("código de pesquisadora", () => {
  it("aceita o código com ou sem hífen, espaços e caixa", async () => {
    const { granted, use } = setup();
    assert.deepEqual(await use.execute("u1", " ph7k2m 9qxa "), { granted: true, already: false });
    assert.deepEqual(granted, ["u1"]);
    assert.deepEqual(await use.execute("u1", "errado"), { granted: true, already: true });
  });
  it("recusa código errado, desativado ou conta de estabelecimento", async () => {
    await assert.rejects(setup().use.execute("u1", "PH-0000-0000"), { reason: "wrong_code" });
    await assert.rejects(setup("user", false).use.execute("u1", CODE), { reason: "wrong_code" });
    await assert.rejects(setup("company").use.execute("u1", CODE), { reason: "not_personal_account" });
  });
  it("cadastro: confere o código sem conta, só sim ou não", async () => {
    assert.equal(await setup().use.check("ph-7k2m-9qxa"), true);
    assert.equal(await setup().use.check("PH-0000-0000"), false);
    assert.equal(await setup().use.check(""), false);
    assert.equal(await setup("user", false).use.check(CODE), false);
  });
  it("não confere código curto nem tipo errado", () => {
    const stored = { salt: SALT, hash: hashResearcherCode(SALT, CODE), active: true };
    assert.equal(researcherCodeMatches(stored, 123), false);
    assert.equal(researcherCodeMatches(stored, "PH7"), false);
  });
});

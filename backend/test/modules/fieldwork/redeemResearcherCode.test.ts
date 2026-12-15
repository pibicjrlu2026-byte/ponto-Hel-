import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { RedeemResearcherCode } from "../../../src/modules/fieldwork/redeemResearcherCode.js";
import type { ResearcherCodeStore } from "../../../src/modules/fieldwork/researcherCodePorts.js";
import { hashResearcherCode, newResearcherCode, researcherCodeId, researcherCodeMatches } from "../../../src/modules/fieldwork/researcherCode.js";
import { redeemCodeInTransaction } from "../../../src/modules/fieldwork/infra/redeemCodeTransaction.js";
import type { Profile, ProfileRepository } from "../../../src/modules/account/ports.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";

const SALT = "sal";
const CODE = "PH-7K2M-9QXA";

function setup(role: Profile["role"] = "user", active = true) {
  const granted: string[] = [];
  const researchers = new Set<string>();
  const stored = {
    id: researcherCodeId(CODE),
    salt: SALT,
    hash: hashResearcherCode(SALT, CODE),
    state: active ? ("issued" as const) : ("revoked" as const),
    expiresAt: 1000,
  };
  const codes: ResearcherCodeStore = {
    redeem: async (uid, _name, code, at) => {
      if (role !== "user") return "not_personal_account";
      if (researchers.has(uid)) return "already";
      if (!researcherCodeMatches(stored, code, at)) return "invalid";
      granted.push(uid);
      researchers.add(uid);
      return "granted";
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
  it("não confere código curto, inválido ou vencido", () => {
    const stored = { id: researcherCodeId(CODE), salt: SALT, hash: hashResearcherCode(SALT, CODE), state: "issued" as const, expiresAt: 0 };
    assert.equal(researcherCodeMatches(stored, 123, 0), false);
    assert.equal(researcherCodeMatches(stored, "PH7", 0), false);
    assert.equal(researcherCodeMatches(stored, CODE, 0), false);
  });

  it("transação impede que uma conta admin resgate código de pesquisadora", async () => {
    const now = 1_800_000_000_000;
    const db = new FakeFirestore(() => now);
    const issued = newResearcherCode(now);
    db.store.set(`researcherCodes/${issued.stored.id}`, {
      ...issued.stored,
      expiresAt: Timestamp.fromMillis(issued.stored.expiresAt),
    });
    db.store.set("admins/admin-user", { grantedBy: "root" });

    const result = await db.asFirestore().runTransaction((transaction) =>
      redeemCodeInTransaction(db.asFirestore(), transaction, {
        uid: "admin-user",
        name: "Admin",
        code: issued.code,
        at: now,
        profileRole: "user",
      }),
    );

    assert.equal(result, "not_personal_account");
    assert.equal(db.store.has("researchers/admin-user"), false);
    assert.equal(db.store.get(`researcherCodes/${issued.stored.id}`)?.state, "issued");
  });
});

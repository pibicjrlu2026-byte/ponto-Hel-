import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { bootstrapFirstAdminInvite, AdminBootstrapRejectedError } from "../../../src/modules/userAdmin/adminBootstrap.js";
import { FirestoreAdminBootstrapStore } from "../../../src/modules/userAdmin/infra/firestoreAdminBootstrapStore.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";

const NOW = 1_800_000_000_000;
const CPF = "52998224725";
const OPERATOR = "operator@example.org";

describe("bootstrap do primeiro convite administrativo", () => {
  it("cria convite hash-only, lock e auditoria atomically para o operador", async () => {
    const db = new FakeFirestore(() => NOW);
    const store = new FirestoreAdminBootstrapStore(db.asFirestore(), OPERATOR);

    const issued = await bootstrapFirstAdminInvite(CPF, OPERATOR, store, NOW);

    assert.match(issued.code, /^AD[A-HJ-NP-Z2-9]{6}$/);
    assert.equal(issued.code.length, 8);
    assert.equal(issued.expiresAt, NOW + 24 * 60 * 60 * 1000);
    assert.equal(db.store.size, 3);
    const invite = [...db.store.entries()].find(([path]) => path.startsWith("adminInvitations/"))![1];
    assert.equal(invite.issuedBy, "firebase-operator-bootstrap");
    assert.equal(JSON.stringify(invite).includes(issued.code), false);
    assert.equal(JSON.stringify(invite).includes(CPF), false);
    assert.equal(db.store.get("system/adminBootstrap")?.state, "invite-issued");
    const audit = [...db.store.entries()].find(([path]) => path.startsWith("adminAudit/"))![1];
    assert.equal(audit.actorUid, `firebase-operator:${OPERATOR}`);
    assert.equal(audit.action, "admin-bootstrap-invite-issued");
    assert.equal(JSON.stringify(db.store).includes(CPF), false);
    assert.equal(JSON.stringify(db.store).includes(issued.code), false);
  });

  it("falha fechada se houver admin, lock prévio ou convite ativo", async (t) => {
    const cases = [
      { path: "admins/existing", data: {}, reason: "admins_exist" },
      { path: "system/adminBootstrap", data: { state: "invite-issued" }, reason: "already_bootstrapped" },
      {
        path: "adminInvitations/existing",
        data: { state: "issued", expiresAt: Timestamp.fromMillis(NOW + 1) },
        reason: "pending_invite",
      },
    ] as const;

    for (const testCase of cases) {
      await t.test(testCase.reason, async () => {
        const db = new FakeFirestore(() => NOW);
        db.store.set(testCase.path, testCase.data);
        const store = new FirestoreAdminBootstrapStore(db.asFirestore(), OPERATOR);

        await assert.rejects(
          bootstrapFirstAdminInvite(CPF, OPERATOR, store, NOW),
          (error: unknown) => error instanceof AdminBootstrapRejectedError && error.reason === testCase.reason,
        );
        assert.equal(db.store.size, 1);
      });
    }
  });

  it("não altera o Firestore para CPF inválido ou identidade de serviço", async () => {
    const db = new FakeFirestore(() => NOW);
    const store = new FirestoreAdminBootstrapStore(db.asFirestore(), OPERATOR);

    await assert.rejects(bootstrapFirstAdminInvite("11111111111", OPERATOR, store, NOW));
    await assert.rejects(bootstrapFirstAdminInvite(CPF, "service@project.iam.gserviceaccount.com", store, NOW));
    assert.equal(db.store.size, 0);
  });

  it("impede uma segunda emissão depois do lock atômico", async () => {
    const db = new FakeFirestore(() => NOW);
    const store = new FirestoreAdminBootstrapStore(db.asFirestore(), OPERATOR);

    await bootstrapFirstAdminInvite(CPF, OPERATOR, store, NOW);
    await assert.rejects(
      bootstrapFirstAdminInvite(CPF, OPERATOR, store, NOW + 1),
      (error: unknown) => error instanceof AdminBootstrapRejectedError && error.reason === "already_bootstrapped",
    );
    assert.equal([...db.store.keys()].filter((path) => path.startsWith("adminInvitations/")).length, 1);
  });
});

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { FirestoreTeamRepository } from "../../../src/modules/team/infra/firestoreTeamRepository.js";
import { RemoveStaffMember } from "../../../src/modules/team/removeStaffMember.js";
import { TeamRejectedError } from "../../../src/modules/team/teamError.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { NOW } from "../../support/fakes.js";

let fake: FakeFirestore;
let team: FirestoreTeamRepository;
let refreshed: string[];
beforeEach(() => {
  fake = new FakeFirestore(() => NOW);
  team = new FirestoreTeamRepository(fake.asFirestore());
  refreshed = [];
  fake.store.set("staff/ze", { pointUid: "padaria", name: "Zé" });
  fake.store.set("staff/rita", { pointUid: "padaria", name: "Rita" });
  fake.store.set("staff/outro", { pointUid: "mercado", name: "Outro" });
});

const remove = () => new RemoveStaffMember(team, { execute: async (p: string) => refreshed.push(p) });
const rejectedWith = (reason: string) => (e: unknown) => e instanceof TeamRejectedError && e.reason === reason;

describe("equipe do ponto (issue #111)", () => {
  it("lista a equipe de cada ponto", async () => {
    assert.deepEqual((await team.staffOf("padaria")).sort(), ["rita", "ze"]);
    assert.deepEqual(await team.member("ze"), { uid: "ze", pointUid: "padaria", name: "Zé" });
    assert.equal(await team.member("ninguem"), null);
  });
  it("a dona remove e o selo é recalculado", async () => {
    await remove().execute("padaria", "ze");
    assert.equal(fake.store.has("staff/ze"), false);
    assert.deepEqual(refreshed, ["padaria"]);
  });
  it("a pessoa pode sair sozinha", async () => {
    await remove().execute("rita", "rita");
    assert.equal(fake.store.has("staff/rita"), false);
  });
  it("outro ponto ou colega não remove; quem não está na equipe dá 404", async () => {
    await assert.rejects(remove().execute("mercado", "ze"), rejectedWith("forbidden"));
    await assert.rejects(remove().execute("rita", "ze"), rejectedWith("forbidden"));
    await assert.rejects(remove().execute("padaria", "ninguem"), rejectedWith("not_found"));
    assert.equal(fake.store.has("staff/ze"), true);
    assert.deepEqual(refreshed, []);
  });
});

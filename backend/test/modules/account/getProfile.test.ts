import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GetProfile } from "../../../src/modules/account/getProfile.js";
import { seededDb } from "../../support/fakes.js";

describe("GetProfile", () => {
  it("devolve o perfil da conta ou null", async () => {
    const getProfile = new GetProfile(seededDb());
    assert.equal((await getProfile.execute("ana"))?.name, "Ana Souza");
    assert.equal(await getProfile.execute("ninguem"), null);
  });
});

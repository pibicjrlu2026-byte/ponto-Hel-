import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GetProtocolForStaff } from "../../../src/modules/training/getProtocolForStaff.js";
import type { Protocol } from "../../../src/modules/training/protocol.js";

const protocol = { version: 3, modules: [] } as unknown as Protocol;
const protocols = { current: async () => protocol, published: async () => [], lastVersion: async () => 0, publish: async () => true, retire: async () => undefined };

describe("protocolo para o painel da equipe", () => {
  it("a equipe lê com o gabarito; outras contas não", async () => {
    const staff = new GetProtocolForStaff({ isAdmin: async (uid) => uid === "ana" }, protocols);
    assert.equal(await staff.execute("ana"), protocol);
    await assert.rejects(staff.execute("zoe"), { reason: "not_admin" });
  });
});

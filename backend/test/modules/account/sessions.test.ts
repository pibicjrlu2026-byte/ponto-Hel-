import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ManageSessions, type StoredSession } from "../../../src/modules/account/sessions.js";
import { HttpError } from "../../../src/shared/http/httpError.js";

describe("aparelhos conectados", () => {
  const setup = () => {
    const data = new Map<string, StoredSession[]>();
    const revoked: string[] = [];
    let now = 1000;
    const store = { list: async (u: string) => data.get(u) ?? [], update: async (u: string, f: (c: StoredSession[]) => StoredSession[]) => { const n = f(data.get(u) ?? []); data.set(u, n); return n; } };
    return { revoked, sessions: new ManageSessions(store, { revokeRefreshTokens: async (u) => void revoked.push(u) }, { now: () => now++ }) };
  };
  it("registra, atualiza o mesmo aparelho e encerra só ele", async () => {
    const { sessions } = setup();
    await sessions.touch("ana", "aparelho-1", "Chrome · Mac");
    await sessions.touch("ana", "aparelho-2", "Safari · iPhone");
    await sessions.touch("ana", "aparelho-1", "Chrome · Mac");
    assert.deepEqual((await sessions.list("ana")).sessions.map((s) => s.id), ["aparelho-1", "aparelho-2"]);
    await sessions.end("ana", "aparelho-2");
    const { history } = await sessions.list("ana");
    assert.deepEqual(history.map((s) => [s.id, s.label, s.endedAt > s.lastSeenAt]), [["aparelho-2", "Safari · iPhone", true]]);
    assert.deepEqual(await sessions.touch("ana", "aparelho-2", "x"), { active: false });
    assert.deepEqual(await sessions.touch("ana", "aparelho-1", "x"), { active: true });
    assert.equal((await sessions.list("bia")).sessions.length, 0);
  });
  it("encerrar todos invalida os logins; id inválido é recusado", async () => {
    const { sessions, revoked } = setup();
    await sessions.touch("ana", "aparelho-1", "x");
    await sessions.endAll("ana");
    assert.deepEqual(revoked, ["ana"]);
    assert.equal((await sessions.list("ana")).sessions.length, 0);
    await assert.rejects(sessions.touch("ana", "../x", "x"), (e: unknown) => e instanceof HttpError && e.status === 422);
  });
});

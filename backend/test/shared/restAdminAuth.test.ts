import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RestAdminAuth } from "../../src/shared/firebase/restAdminAuth.js";

type Call = { url: string; auth: string | null; body: Record<string, unknown> };

function setup(reply: (call: Call) => { status: number; json: unknown }) {
  const calls: Call[] = [];
  const fakeFetch = (async (url: string, init: RequestInit) => {
    const call: Call = { url, auth: new Headers(init.headers).get("authorization"), body: JSON.parse(String(init.body)) };
    calls.push(call);
    const { status, json } = reply(call);
    return new Response(JSON.stringify(json), { status });
  }) as unknown as typeof fetch;
  const auth = new RestAdminAuth("proj-x", { getAccessToken: async () => ({ access_token: "tok" }) }, fakeFetch);
  return { auth, calls };
}

const BASE = "https://identitytoolkit.googleapis.com/v1/projects/proj-x";

describe("RestAdminAuth", () => {
  it("apaga o login com o token da conta de serviço", async () => {
    const { auth, calls } = setup(() => ({ status: 200, json: {} }));
    await auth.deleteUser("u1");
    assert.deepEqual(calls, [{ url: `${BASE}/accounts:delete`, auth: "Bearer tok", body: { localId: "u1" } }]);
  });

  it("acha o uid pelo login", async () => {
    const { auth, calls } = setup(() => ({ status: 200, json: { users: [{ localId: "u9" }] } }));
    assert.deepEqual(await auth.getUserByEmail("abc@x"), { uid: "u9" });
    assert.deepEqual(calls[0]?.body, { email: ["abc@x"] });
  });

  it("login inexistente vira auth/user-not-found", async () => {
    const { auth } = setup(() => ({ status: 200, json: {} }));
    await assert.rejects(auth.getUserByEmail("abc@x"), { code: "auth/user-not-found" });
  });

  it("erro da API vira o código do Admin SDK", async () => {
    const { auth } = setup(() => ({ status: 400, json: { error: { message: "USER_NOT_FOUND" } } }));
    await assert.rejects(auth.deleteUser("u1"), { code: "auth/user-not-found" });
    const other = setup(() => ({ status: 500, json: { error: { message: "INTERNAL" } } }));
    await assert.rejects(other.auth.deleteUser("u1"), { code: "auth/internal-error" });
  });

  it("troca a senha e invalida as sessões", async () => {
    const { auth, calls } = setup(() => ({ status: 200, json: {} }));
    await auth.updateUser("u1", { password: "nova-senha-1" });
    const before = Math.floor(Date.now() / 1000);
    await auth.revokeRefreshTokens("u1");
    const [update, revoke] = calls;
    assert.deepEqual(update?.body, { localId: "u1", password: "nova-senha-1" });
    assert.equal(revoke?.url, `${BASE}/accounts:update`);
    assert.ok(Number(revoke?.body.validSince) >= before);
  });
});

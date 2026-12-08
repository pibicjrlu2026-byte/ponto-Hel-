import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../support/env.js";
import { requireUser, verifyIdToken } from "../../src/shared/http/auth.js";
import { HttpError } from "../../src/shared/http/httpError.js";
import { clientIp, readJsonBody } from "../../src/shared/http/request.js";
import { json, preflight, problem, PUBLIC_CACHE } from "../../src/shared/http/response.js";
import { publicConfig, serviceAccount } from "../../src/shared/config.js";

describe("respostas HTTP", () => {
  it("json com ETag responde 304 quando nada mudou", async () => {
    const first = json({ a: 1 }, { cache: PUBLIC_CACHE });
    const etag = first.headers.get("etag")!;
    assert.equal(first.status, 200);
    const again = json({ a: 1 }, { cache: PUBLIC_CACHE, request: new Request("http://x", { headers: { "if-none-match": etag } }) });
    assert.equal(again.status, 304);
    assert.equal(json({ a: 1 }).headers.get("cache-control"), "no-store");
  });
  it("problem segue a RFC 9457 e preflight libera CORS", async () => {
    const p = problem(422, "Inválido", { campo: "lat" });
    assert.equal(p.headers.get("content-type"), "application/problem+json; charset=utf-8");
    assert.deepEqual(await p.json(), { type: "about:blank", title: "Inválido", status: 422, campo: "lat" });
    assert.equal(preflight().status, 204);
  });
  it("readJsonBody recusa corpo grande ou malformado com 400", async () => {
    const post = (body: string) => new Request("http://x", { method: "POST", body });
    assert.deepEqual(await readJsonBody(post('{"ok":true}')), { ok: true });
    await assert.rejects(readJsonBody(post("x".repeat(100)), 10), (e: unknown) => e instanceof HttpError && e.status === 400);
    await assert.rejects(readJsonBody(post("{")), (e: unknown) => e instanceof HttpError && e.status === 400);
  });
  it("sem token não autentica", async () => {
    assert.equal(await verifyIdToken(new Request("http://x")), null);
    assert.equal(await verifyIdToken(new Request("http://x", { headers: { authorization: "Bearer invalido" } })), null);
    await assert.rejects(requireUser(new Request("http://x")), (e: unknown) => e instanceof HttpError && e.status === 401);
  });
  it("identifica o IP do cliente pelos cabeçalhos do proxy", () => {
    assert.equal(clientIp(new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" } })), "1.2.3.4");
    assert.equal(clientIp(new Request("http://x", { headers: { "x-real-ip": "5.6.7.8" } })), "5.6.7.8");
    assert.equal(clientIp(new Request("http://x")), "desconhecido");
  });
});

describe("configuração", () => {
  it("lê variáveis e conta de serviço opcional", () => {
    assert.equal(publicConfig().projectId, "demo-ponto-helo");
    delete process.env.FIREBASE_SERVICE_ACCOUNT;
    assert.equal(serviceAccount(), null);
    process.env.FIREBASE_SERVICE_ACCOUNT = Buffer.from(JSON.stringify({ project_id: "p" })).toString("base64");
    assert.equal(serviceAccount()?.project_id, "p");
    delete process.env.FIREBASE_SERVICE_ACCOUNT;
    const saved = process.env.FIREBASE_API_KEY;
    delete process.env.FIREBASE_API_KEY;
    assert.throws(() => publicConfig());
    process.env.FIREBASE_API_KEY = saved;
  });
});

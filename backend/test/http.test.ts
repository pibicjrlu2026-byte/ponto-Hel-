import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { verifyIdToken } from "../src/http/auth.js";
import { json, preflight, problem, PUBLIC_CACHE, readJson } from "../src/http/response.js";
import { publicConfig, serviceAccount } from "../src/infra/config.js";
import { RestPointsReader } from "../src/infra/firestoreRest.js";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});
process.env.FIREBASE_PROJECT_ID = "demo-ponto-helo";
process.env.FIREBASE_API_KEY = "chave-de-teste";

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
  it("readJson recusa corpo grande", async () => {
    assert.deepEqual(await readJson(new Request("http://x", { method: "POST", body: '{"ok":true}' })), { ok: true });
    await assert.rejects(readJson(new Request("http://x", { method: "POST", body: "x".repeat(100) }), 10));
  });
  it("sem token não autentica", async () => {
    assert.equal(await verifyIdToken(new Request("http://x")), null);
    assert.equal(await verifyIdToken(new Request("http://x", { headers: { authorization: "Bearer invalido" } })), null);
  });
});

describe("configuração e leitura pública", () => {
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
  it("converte a resposta REST do Firestore em pontos públicos", async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify([
          { document: { name: "projects/p/databases/(default)/documents/points/loja", fields: { name: { stringValue: "Padaria" }, status: { stringValue: "liberado" }, lat: { doubleValue: -9.5 }, lng: { doubleValue: -35.7 }, count: { integerValue: "3" }, open: { booleanValue: true }, at: { timestampValue: "2026-12-08T00:00:00Z" } } } },
          { document: { name: "projects/p/databases/(default)/documents/points/x", fields: { name: { stringValue: "X" }, status: { stringValue: "pending" }, lat: { doubleValue: 0 }, lng: { doubleValue: 0 } } } },
          { readTime: "2026-12-08T00:00:00Z" },
        ]),
      );
    assert.deepEqual((await new RestPointsReader().listApproved()).map((p) => p.id), ["loja"]);
    globalThis.fetch = async () => new Response("erro", { status: 500 });
    await assert.rejects(new RestPointsReader().listApproved());
  });
});

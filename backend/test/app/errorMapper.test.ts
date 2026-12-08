import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { endpoint } from "../../src/app/endpoint.js";
import { toProblemResponse } from "../../src/app/errorMapper.js";
import { AlertRejectedError } from "../../src/modules/alerts/createAlerts.js";
import { RouteTooFarError } from "../../src/modules/route/planWalkingRoute.js";
import { SafetyCodeRejectedError } from "../../src/modules/safetyCode/getSafetyCode.js";
import { HttpError } from "../../src/shared/http/httpError.js";

const silent = () => undefined;

describe("tradução de erros em respostas", () => {
  it("erro interno vira 503 genérico e o detalhe só vai para o log", async () => {
    const logged: unknown[] = [];
    const internal = new Error("FirebaseError: 7 PERMISSION_DENIED users/ana at Firestore.get (node_modules/x.js:10)");
    const res = toProblemResponse(internal, "Não foi possível agora", (_msg, e) => logged.push(e));
    const text = await res.text();
    assert.equal(res.status, 503);
    assert.deepEqual(JSON.parse(text), { type: "about:blank", title: "Não foi possível agora", status: 503 });
    assert.doesNotMatch(text, /Firebase|PERMISSION|node_modules|users\/ana/);
    assert.deepEqual(logged, [internal]);
  });
  it("erros de domínio viram status e títulos fixos em português", async () => {
    const forbidden = toProblemResponse(new AlertRejectedError("profile_not_found"), undefined, silent);
    assert.equal(forbidden.status, 403);
    assert.doesNotMatch(await forbidden.text(), /profile_not_found|perfil/i);
    assert.equal(toProblemResponse(new AlertRejectedError("invalid_location"), undefined, silent).status, 422);
    assert.equal(toProblemResponse(new AlertRejectedError("no_recipients"), undefined, silent).status, 404);
    assert.equal(toProblemResponse(new RouteTooFarError(), undefined, silent).status, 422);
    assert.equal(toProblemResponse(new SafetyCodeRejectedError("forbidden"), undefined, silent).status, 403);
    assert.equal(toProblemResponse(new SafetyCodeRejectedError("not_approved"), undefined, silent).status, 404);
  });
  it("HttpError mantém status, extras e cabeçalhos", async () => {
    const res = toProblemResponse(new HttpError(429, "Muitas", {}, { "Retry-After": "9" }));
    assert.equal(res.status, 429);
    assert.equal(res.headers.get("retry-after"), "9");
  });
  it("endpoint nunca deixa a exceção escapar", async () => {
    const original = console.error;
    console.error = silent;
    try {
      const handler = endpoint(async () => { throw new TypeError("Cannot read properties of undefined (reading 'x')"); });
      const res = await handler(new Request("http://x"));
      assert.equal(res.status, 503);
      assert.doesNotMatch(await res.text(), /TypeError|undefined/);
    } finally {
      console.error = original;
    }
  });
});

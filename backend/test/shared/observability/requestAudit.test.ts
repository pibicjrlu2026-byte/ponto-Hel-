import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readJsonBody } from "../../../src/shared/http/request.js";
import { FirestoreOpsSink } from "../../../src/shared/observability/firestoreOpsSink.js";
import type { OpsEvent } from "../../../src/shared/observability/opsLog.js";
import { auditOf, deviceOf, noteActor, placeOf } from "../../../src/shared/observability/requestAudit.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";

const CHROME = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const event = (actorUid: string | null): OpsEvent => ({ at: 1000, level: "info", source: "api", route: "/r", method: "POST", status: 200, durationMs: 1, requestId: "r", message: null, actorUid, device: "Chrome · Android", place: "Maceió, AL", fields: ["name"] });

describe("auditoria da requisição", () => {
  it("guarda quem chamou, aparelho, cidade e só os nomes dos campos", async () => {
    const request = new Request("https://x.app/api/me", { method: "POST", headers: { "user-agent": CHROME, "x-vercel-ip-city": "Macei%C3%B3", "x-vercel-ip-country-region": "AL" }, body: JSON.stringify({ cpf: "74124452276", name: "Ana", "74124452276": 1 }) });
    await readJsonBody(request);
    noteActor(request, "ana");
    assert.deepEqual(auditOf(request), { actorUid: "ana", fields: ["cpf", "name"], device: "Chrome · Android", place: "Maceió, AL" });
  });

  it("reconhece o aplicativo e não inventa o que não sabe", () => {
    assert.equal(deviceOf("okhttp/4.12.0"), "Aplicativo · Android");
    assert.equal(deviceOf("PontoHelo/1 CFNetwork/1490 Darwin/23"), "Aplicativo · iPhone (iOS)");
    assert.equal(deviceOf("vercel-cron/1.0"), null);
    assert.equal(placeOf(new Headers()), null);
    assert.equal(placeOf(new Headers({ "x-vercel-ip-city": "%E0%A4%A" })), null);
  });

  it("identifica equipe e ponto; da usuária fica só o tipo de conta", async () => {
    const fake = new FakeFirestore(() => 1000);
    fake.store.set("admins/adm", { role: "admin" });
    fake.store.set("users/adm", { name: "Bia", role: "user" });
    fake.store.set("users/loja", { name: "Padaria", role: "company" });
    fake.store.set("users/ana", { name: "Ana", role: "user" });
    const sink = new FirestoreOpsSink(fake.asFirestore());
    for (const uid of ["adm", "loja", "ana", null]) await sink.record(event(uid));
    const seen = (await sink.recent(10)).map((e) => [e.actorProfile, e.actorName]);
    assert.deepEqual(new Set(seen.map(String)), new Set([["admin", "Bia"], ["company", "Padaria"], ["user", null], [null, null]].map(String)));
    assert.ok(![...fake.store].some(([path, d]) => path.startsWith("opsEvents/") && JSON.stringify(d).includes('"ana"')));
  });
});

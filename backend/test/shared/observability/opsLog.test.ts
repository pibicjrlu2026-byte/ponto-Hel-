import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { endpoint } from "../../../src/app/endpoint.js";
import { HttpError } from "../../../src/shared/http/httpError.js";
import { classify, routeLabel, sanitizeMessage, summarize, type OpsEvent, type OpsSink } from "../../../src/shared/observability/opsLog.js";
import { recordClientError, setOpsSink } from "../../../src/shared/observability/tracer.js";

class MemorySink implements OpsSink {
  events: OpsEvent[] = [];
  async record(e: OpsEvent) {
    this.events.push(e);
  }
  async recent() {
    return this.events;
  }
}

const quiet = <T>(fn: () => Promise<T>) => {
  const { log, warn, error } = console;
  console.log = console.warn = console.error = () => undefined;
  return fn().finally(() => {
    Object.assign(console, { log, warn, error });
  });
};
const appRequest = new Request("https://x.app/api/me?action=client-error", { method: "POST" });
const flush = () => new Promise((r) => setTimeout(r, 5));

afterEach(() => setOpsSink(undefined));

describe("rastreabilidade: classificação e privacidade", () => {
  it("falha = erro gravado; 4xx = aviso só no log; ação concluída = registro; leitura não grava", () => {
    assert.deepEqual(classify("POST", 503), { level: "error", persist: true });
    assert.deepEqual(classify("GET", 500), { level: "error", persist: true });
    assert.deepEqual(classify("POST", 422), { level: "warn", persist: false });
    assert.deepEqual(classify("POST", 201), { level: "info", persist: true });
    assert.deepEqual(classify("GET", 200), { level: "info", persist: false });
  });

  it("rota sem IDs nem parâmetros com dados", () => {
    assert.equal(routeLabel("https://x.app/api/points/dz0MvZn1PKcnX971zYedK8OvM5g1?lat=-9.5"), "/api/points/:id");
    assert.equal(routeLabel("https://x.app/api/me?action=researcher-code&code=PH"), "/api/me?action=researcher-code");
  });

  it("mensagem sem e-mail, CPF, telefone nem ID", () => {
    const m = sanitizeMessage(new Error("No document users/dz0MvZn1PKcnX971zYedK8OvM5g1 for ana@exemplo.com cpf 741.244.522-76 tel (82) 99999-0000"))!;
    assert.match(m, /^Error: No document/);
    assert.doesNotMatch(m, /dz0Mv|ana@|741|99999/);
    assert.equal(sanitizeMessage(null), null);
    assert.ok(sanitizeMessage("x".repeat(1000))!.length <= 300);
  });

  it("resumo das últimas 24 h", () => {
    const now = Date.now();
    const e = (level: OpsEvent["level"], ago: number): OpsEvent => ({ at: now - ago, level, source: "api", route: "/r", method: "POST", status: 0, durationMs: 1, requestId: "r", message: null });
    const s = summarize([e("error", 1000), e("error", 2 * 86_400_000), e("info", 10)], now);
    assert.equal(s.errors24h, 1);
    assert.equal(s.completed24h, 1);
  });
});

describe("rastreabilidade: endpoint", () => {
  it("erro inesperado vira 503, com X-Request-Id, e fica gravado como erro", async () => {
    const sink = new MemorySink();
    setOpsSink(sink);
    const handler = endpoint(async () => {
      throw new TypeError("Cannot read properties of undefined (reading 'lat')");
    });
    const res = await quiet(() => handler(new Request("https://x.app/api/alerts", { method: "POST", headers: { "x-vercel-id": "gru1::abc" } })));
    await flush();
    assert.equal(res.status, 503);
    assert.equal(res.headers.get("X-Request-Id"), "gru1::abc");
    assert.equal(sink.events.length, 1);
    assert.equal(sink.events[0]!.level, "error");
    assert.equal(sink.events[0]!.route, "/api/alerts");
    assert.match(sink.events[0]!.message!, /TypeError/);
  });

  it("ação concluída fica registrada; recusa (4xx) e leitura não", async () => {
    const sink = new MemorySink();
    setOpsSink(sink);
    const ok = endpoint(async () => new Response(null, { status: 201 }));
    const refused = endpoint(async () => {
      throw new HttpError(422, "inválido");
    });
    const read = endpoint(async () => new Response("{}"));
    await quiet(async () => {
      await ok(new Request("https://x.app/api/admin/training/publish?action=decide-point", { method: "POST" }));
      await refused(new Request("https://x.app/api/alerts", { method: "POST" }));
      await read(new Request("https://x.app/api/points"));
    });
    await flush();
    assert.deepEqual(sink.events.map((e) => [e.level, e.route, e.status]), [["info", "/api/admin/training/publish?action=decide-point", 201]]);
  });

  it("erro relatado pelo app: tela validada, mensagem limpa", async () => {
    const sink = new MemorySink();
    setOpsSink(sink);
    await quiet(async () => recordClientError({ message: "Falhou para 741.244.522-76", screen: "/estabelecimento", kind: "api", status: 503 }, "req", appRequest));
    await quiet(async () => recordClientError({ message: "x", screen: "<script>" }, "req", appRequest));
    await flush();
    assert.equal(sink.events[0]!.source, "app");
    assert.equal(sink.events[0]!.route, "/estabelecimento");
    assert.equal(sink.events[0]!.method, "APP-API");
    assert.doesNotMatch(sink.events[0]!.message!, /741/);
    assert.equal(sink.events[1]!.route, "?");
  });
});

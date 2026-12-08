import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, describe, it } from "node:test";
import "../support/env.js";
import { GET as retention } from "../../api/cron/retention.js";

const call = (authorization?: string) =>
  retention(new Request("http://x/api/cron/retention", { headers: authorization ? { authorization } : {} }));

afterEach(() => {
  delete process.env.CRON_SECRET;
});

describe("rota agendada de retenção", () => {
  it("sem CRON_SECRET configurado fica fechada (503)", async () => {
    const res = await call("Bearer qualquer");
    assert.equal(res.status, 503);
    assert.equal((await res.json()).title, "Tarefa agendada não configurada");
  });
  it("segredo errado ou ausente responde 401", async () => {
    process.env.CRON_SECRET = "segredo-de-teste";
    assert.equal((await call()).status, 401);
    assert.equal((await call("Bearer outro")).status, 401);
    assert.equal((await call("segredo-de-teste")).status, 401);
  });
  it("segredo certo passa da autenticação (503 só porque o teste não tem conta de serviço)", async () => {
    process.env.CRON_SECRET = "segredo-de-teste";
    const res = await call("Bearer segredo-de-teste");
    assert.equal(res.status, 503);
    assert.equal((await res.json()).title, "Serviço não configurado");
  });
  it("vercel.json agenda a rotina uma vez por dia", () => {
    const vercel = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8")) as { crons: { path: string; schedule: string }[] };
    assert.deepEqual(vercel.crons, [{ path: "/api/cron/retention", schedule: "0 6 * * *" }]);
  });
});

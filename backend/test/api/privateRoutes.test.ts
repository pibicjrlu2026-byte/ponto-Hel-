import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../support/env.js";
import { GET as adminQuery, POST as adminAction } from "../../api/admin/training/publish.js";
import { GET as alertHistory, POST as createAlert } from "../../api/alerts.js";
import { DELETE as removeDevice, POST as registerDevice } from "../../api/devices.js";
import { POST as sendLocations } from "../../api/locations.js";
import { GET as me, POST as meAction } from "../../api/me.js";
import { GET as pointsQuery, POST as pointsAction } from "../../api/points/index.js";
import { GET as safetyCode } from "../../api/safety-code.js";
import { GET as getTraining, POST as trainingAction } from "../../api/training/index.js";

const handlers = { publishProtocol: adminAction, createAlert, registerDevice, removeDevice, sendLocations, me, safetyCode, getTraining };
const trainingActions = ["progress", "submit", "check"];

describe("rotas com login", () => {
  for (const [name, handler] of Object.entries(handlers)) {
    it(`${name} sem token responde 401 em problem+json`, async () => {
      const res = await handler(new Request("http://x/api", { method: "POST", body: "{}", headers: { authorization: "Bearer token-falso" } }));
      assert.equal(res.status, 401);
      assert.equal(res.headers.get("content-type"), "application/problem+json; charset=utf-8");
    });
  }
  it("ações sem parâmetros aceitam o POST sem corpo: param no login, não em 400", async () => {
    for (const action of ["delete-account", "clear-history", "recovery-email-remove", "company-resubmit"]) {
      const res = await meAction(new Request(`http://x/api/me?action=${action}`, { method: "POST", headers: { authorization: "Bearer token-falso" } }));
      assert.equal(res.status, 401, action);
    }
  });
  for (const action of trainingActions) {
    it(`training ${action} sem token responde 401`, async () => {
      const res = await trainingAction(new Request(`http://x/api/training?action=${action}`, { method: "POST", body: "{}", headers: { authorization: "Bearer token-falso" } }));
      assert.equal(res.status, 401);
    });
  }
  // Rotas reescritas pelo vercel.json para funções que já existem.
  const rewritten = [
    ["email-verification (/api/email-verification)", meAction, "http://x/api/me?action=email-verification"],
    ["clear-history", meAction, "http://x/api/me?action=clear-history"],
    ["delete-account", meAction, "http://x/api/me?action=delete-account"],
    ["recovery-email", meAction, "http://x/api/me?action=recovery-email"],
    ["recovery-email-remove", meAction, "http://x/api/me?action=recovery-email-remove"],
    ["cancelar alerta", createAlert, "http://x/api/alerts?action=cancel"],
    ["decide-point (/api/admin/points/decide)", adminAction, "http://x/api/admin/training/publish?action=decide-point"],
    ["export-link (/api/admin/export/link)", adminAction, "http://x/api/admin/training/publish?action=export-link"],
    ["metrics (/api/admin/metrics)", adminQuery, "http://x/api/admin/training/publish?action=metrics"],
    ["export com Authorization (/api/admin/export)", adminQuery, "http://x/api/admin/training/publish?action=export&dataset=pontos&format=csv"],
    ["access-codes", adminQuery, "http://x/api/admin/training/publish?action=access-codes"],
    ["access-code-revoke", adminAction, "http://x/api/admin/training/publish?action=access-code-revoke"],
  ] as const;
  for (const [name, handler, url] of rewritten) {
    it(`${name} sem token responde 401`, async () => {
      const init = handler === adminQuery ? {} : { method: "POST", body: "{}" };
      const res = await handler(new Request(url, { ...init, headers: { authorization: "Bearer token-falso" } }));
      assert.equal(res.status, 401);
    });
  }
  it("histórico de alertas (GET) sem token responde 401; sem a ação, 404", async () => {
    assert.equal((await alertHistory(new Request("http://x/api/alerts?action=history", { headers: { authorization: "Bearer token-falso" } }))).status, 401);
    assert.equal((await alertHistory(new Request("http://x/api/alerts"))).status, 404);
  });
  it("coleta em campo: etapas, rascunhos e senha provisória sem token respondem 401; ação desconhecida, 404/405", async () => {
    const auth = { authorization: "Bearer token-falso" };
    assert.equal((await pointsQuery(new Request("http://x/api/points?action=fieldwork-stages", { headers: auth }))).status, 401);
    for (const action of ["drafts", "first-access&id=loja"]) assert.equal((await pointsQuery(new Request(`http://x/api/points?action=${action}`, { headers: auth }))).status, 401, action);
    for (const action of ["save-draft", "delete-draft", "point-access"]) assert.equal((await pointsAction(new Request(`http://x/api/points?action=${action}`, { method: "POST", body: "{}", headers: auth }))).status, 401, action);
    assert.equal((await pointsQuery(new Request("http://x/api/points?action=outra"))).status, 404);
    assert.equal((await pointsAction(new Request("http://x/api/points", { method: "POST", body: "{}" }))).status, 405);
  });
  it("e-mail de recuperação (GET) sem token responde 401", async () => {
    const res = await me(new Request("http://x/api/me?action=recovery-email", { headers: { authorization: "Bearer token-falso" } }));
    assert.equal(res.status, 401);
  });
  it("ação desconhecida em /api/me e na função de admin responde 404", async () => {
    assert.equal((await meAction(new Request("http://x/api/me?action=outra", { method: "POST", body: "{}" }))).status, 404);
    assert.equal((await adminAction(new Request("http://x/api/admin/training/publish?action=outra", { method: "POST", body: "{}" }))).status, 404);
  });
  it("GET da função de admin sem ação conhecida responde 404", async () => {
    assert.equal((await adminQuery(new Request("http://x/api/admin/training/publish"))).status, 404);
    assert.equal((await adminQuery(new Request("http://x/api/admin/training/publish?action=publish"))).status, 404);
  });
  it("link de exportação inválido responde 403 sem consultar nada", async () => {
    process.env.EXPORT_LINK_SECRET = "segredo-de-teste";
    try {
      const res = await adminQuery(new Request("http://x/api/admin/training/publish?action=export&token=abc.def"));
      assert.equal(res.status, 403);
      assert.equal(res.headers.get("content-type"), "application/problem+json; charset=utf-8");
    } finally {
      delete process.env.EXPORT_LINK_SECRET;
    }
    assert.equal((await adminQuery(new Request("http://x/api/admin/training/publish?action=export&token=abc.def"))).status, 403);
  });
  it("ação de formação desconhecida responde 404", async () => {
    const res = await trainingAction(new Request("http://x/api/training?action=outra", { method: "POST", body: "{}" }));
    assert.equal(res.status, 404);
  });
});

describe("recuperação de senha sem login (issue #154)", () => {
  const post = (action: string, body: unknown, ip: string) =>
    meAction(new Request(`http://x/api/me?action=${action}`, { method: "POST", body: JSON.stringify(body), headers: { "x-forwarded-for": ip } }));

  it("CPF inválido responde 422; sem conta de serviço, 503 igual para qualquer CPF válido", async () => {
    assert.equal((await post("password-reset", { cpf: "123" }, "10.0.0.1")).status, 422);
    assert.equal((await post("password-reset", {}, "10.0.0.1")).status, 422);
    const a = await post("password-reset", { cpf: "529.982.247-25" }, "10.0.0.2");
    const b = await post("password-reset", { cpf: "111.444.777-35" }, "10.0.0.2");
    assert.equal(a.status, 503);
    assert.deepEqual(await a.json(), await b.json());
  });
  it("limita os pedidos por IP (429 com Retry-After)", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await post("password-reset", { cpf: "529.982.247-25" }, "10.0.0.3")).status);
    assert.deepEqual(statuses, [503, 503, 503, 503, 503, 429]);
    assert.equal((await post("password-reset", { cpf: "529.982.247-25" }, "10.0.0.4")).status, 503, "outro IP segue");
  });
  it("confirmação também é limitada por IP", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await post("password-reset-confirm", { token: "x", password: "y" }, "10.0.0.5")).status);
    assert.equal(statuses.at(-1), 429);
  });
});

describe("limite de funções da Vercel (plano Hobby)", () => {
  it("o projeto tem no máximo 12 funções em api/", async () => {
    const { readdirSync } = await import("node:fs");
    const files = (readdirSync("api", { recursive: true }) as string[]).filter((f) => f.endsWith(".ts"));
    assert.ok(files.length <= 12, `${files.length} funções: ${files.join(", ")}`);
  });
});

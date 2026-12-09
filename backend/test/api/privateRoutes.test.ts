import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../support/env.js";
import { GET as adminQuery, POST as adminAction } from "../../api/admin/training/publish.js";
import { POST as createAlert } from "../../api/alerts.js";
import { DELETE as removeDevice, POST as registerDevice } from "../../api/devices.js";
import { POST as sendLocations } from "../../api/locations.js";
import { GET as me, POST as meAction } from "../../api/me.js";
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
  for (const action of trainingActions) {
    it(`training ${action} sem token responde 401`, async () => {
      const res = await trainingAction(new Request(`http://x/api/training?action=${action}`, { method: "POST", body: "{}", headers: { authorization: "Bearer token-falso" } }));
      assert.equal(res.status, 401);
    });
  }
  // Rotas reescritas pelo vercel.json para funções que já existem.
  const rewritten = [
    ["team-remove (/api/team/remove)", meAction, "http://x/api/me?action=team-remove"],
    ["clear-history", meAction, "http://x/api/me?action=clear-history"],
    ["delete-account", meAction, "http://x/api/me?action=delete-account"],
    ["cancelar alerta", createAlert, "http://x/api/alerts?action=cancel"],
    ["decide-point (/api/admin/points/decide)", adminAction, "http://x/api/admin/training/publish?action=decide-point"],
    ["export-link (/api/admin/export/link)", adminAction, "http://x/api/admin/training/publish?action=export-link"],
    ["metrics (/api/admin/metrics)", adminQuery, "http://x/api/admin/training/publish?action=metrics"],
    ["export com Authorization (/api/admin/export)", adminQuery, "http://x/api/admin/training/publish?action=export&dataset=pontos&format=csv"],
  ] as const;
  for (const [name, handler, url] of rewritten) {
    it(`${name} sem token responde 401`, async () => {
      const init = handler === adminQuery ? {} : { method: "POST", body: "{}" };
      const res = await handler(new Request(url, { ...init, headers: { authorization: "Bearer token-falso" } }));
      assert.equal(res.status, 401);
    });
  }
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

describe("limite de funções da Vercel (plano Hobby)", () => {
  it("o projeto tem no máximo 12 funções em api/", async () => {
    const { readdirSync } = await import("node:fs");
    const files = (readdirSync("api", { recursive: true }) as string[]).filter((f) => f.endsWith(".ts"));
    assert.ok(files.length <= 12, `${files.length} funções: ${files.join(", ")}`);
  });
});

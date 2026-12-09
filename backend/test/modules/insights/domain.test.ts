import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createExportToken, exportLinkSecret, parseExportRequest, verifyExportToken } from "../../../src/modules/insights/exportLink.js";
import { toCsv } from "../../../src/modules/insights/formats.js";
import { median } from "../../../src/modules/insights/metrics.js";
import { susScore } from "../../../src/modules/insights/sus.js";

const NOW = Date.UTC(2026, 11, 8);
const payload = { dataset: "pontos" as const, format: "csv" as const, territorio: null, de: "2026-12-01", ate: null, uid: "admin", exp: NOW + 60_000 };

describe("link de download", () => {
  it("confere assinatura, prazo e conteúdo", () => {
    const token = createExportToken(payload, "segredo");
    assert.deepEqual(verifyExportToken(token, "segredo", NOW), payload);
    assert.equal(verifyExportToken(token, "outro-segredo", NOW), null);
    assert.equal(verifyExportToken(token, "segredo", NOW + 60_000), null, "vencido");
    const [body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ ...payload, uid: "outra" })).toString("base64url");
    assert.equal(verifyExportToken(`${forged}.${sig}`, "segredo", NOW), null);
    assert.equal(verifyExportToken(`${body}`, "segredo", NOW), null);
    assert.equal(verifyExportToken(`${body}.${sig}.x`, "segredo", NOW), null);
    const invalid = createExportToken({ ...payload, dataset: "usuarias" as never }, "segredo");
    assert.equal(verifyExportToken(invalid, "segredo", NOW), null);
  });
  it("lê o pedido de exportação", () => {
    assert.deepEqual(parseExportRequest({ dataset: "alertas", format: "geojson", territorio: "", de: null }), { dataset: "alertas", format: "geojson", territorio: null, de: null, ate: null });
    assert.equal(parseExportRequest({ dataset: "usuarias", format: "csv" }), null);
    assert.equal(parseExportRequest({ dataset: "pontos", format: "xlsx" }), null);
    assert.equal(parseExportRequest({ dataset: "pontos", format: "csv", territorio: "../x" }), null);
    assert.equal(parseExportRequest({ dataset: "pontos", format: "csv", de: "ontem" }), null);
    assert.equal(parseExportRequest("pontos"), null);
  });
  it("segredo: variável própria ou derivado da conta de serviço", () => {
    assert.equal(exportLinkSecret({ EXPORT_LINK_SECRET: "abc" }), "abc");
    const derived = exportLinkSecret({ FIREBASE_SERVICE_ACCOUNT: "conta" });
    assert.ok(derived && derived !== "conta" && derived.length >= 40);
    assert.equal(exportLinkSecret({}), null);
  });
});

describe("CSV", () => {
  it("escapa aspas, vírgulas e quebras, e neutraliza fórmulas sem mexer em números negativos", () => {
    const csv = toCsv(["a", "b", "c", "d"], [{ a: 'diz "oi", tchau', b: "+SOMA(1)", c: -9.5, d: null }, { a: "linha\nnova", b: "@x", c: 0, d: "ok" }]);
    assert.equal(csv, '﻿a,b,c,d\r\n"diz ""oi"", tchau",\'+SOMA(1),-9.5,\r\n"linha\nnova",\'@x,0,ok\r\n');
  });
});

describe("SUS e mediana", () => {
  it("nota SUS de 0 a 100", () => {
    assert.equal(susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]), 100);
    assert.equal(susScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5]), 0);
    assert.equal(susScore([4, 2, 4, 2, 4, 2, 4, 2, 4, 2]), 75);
    assert.equal(susScore([4, 2, 4]), null);
    assert.equal(susScore([6, 2, 4, 2, 4, 2, 4, 2, 4, 2]), null);
    assert.equal(susScore("x"), null);
  });
  it("mediana", () => {
    assert.equal(median([]), null);
    assert.equal(median([3, 1, 2]), 2);
    assert.equal(median([1, 2, 3, 10]), 2.5);
  });
});

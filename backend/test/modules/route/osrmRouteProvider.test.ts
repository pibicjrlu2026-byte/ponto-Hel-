import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { instructionFor, parseOsrm } from "../../../src/modules/route/infra/osrmResponse.js";
import { OsrmRouteProvider } from "../../../src/modules/route/infra/osrmRouteProvider.js";
import { restoreFetch } from "../../support/env.js";
import { A, B, osrmBody } from "./osrmFixture.js";

afterEach(restoreFetch);

describe("adaptador OSRM", () => {
  it("converte a resposta do OSRM para [lat, lng] com passos em português", () => {
    const r = parseOsrm(osrmBody)!;
    assert.equal(r.distanceM, 900);
    assert.equal(r.durationS, 692); // 900 m / 1,3 m/s é maior que os 600 s do OSRM
    assert.deepEqual(r.path[0], [-9.55, -35.77]);
    assert.deepEqual(r.steps.map((s) => s.instruction), ["Comece a caminhar na Rua A", "Vire à esquerda para a Av. B", "Você chegou ao ponto de acolhimento"]);
    assert.equal(r.approximate, false);
    assert.equal(parseOsrm({ code: "NoRoute" }), null);
    assert.equal(parseOsrm(null), null);
  });
  it("instruções cobrem rotatória, continuação e manobra desconhecida", () => {
    assert.equal(instructionFor({ type: "roundabout" }, "Praça"), "Entre na rotatória para a Praça");
    assert.equal(instructionFor({ type: "new name" }, ""), "Continue");
    assert.equal(instructionFor({ type: "turn", modifier: "xyz" }, ""), "Siga em frente");
  });
  it("provedor OSRM monta a URL com lng,lat e trata erro HTTP", async () => {
    let url = "";
    globalThis.fetch = (async (u: string) => { url = u; return new Response(JSON.stringify(osrmBody)); }) as typeof fetch;
    const p = new OsrmRouteProvider("http://osrm");
    assert.equal((await p.walking(A, B))!.distanceM, 900);
    assert.match(url, /^http:\/\/osrm\/route\/v1\/foot\/-35.77,-9.55;-35.776,-9.556\?/);
    globalThis.fetch = (async () => new Response("x", { status: 500 })) as typeof fetch;
    assert.equal(await p.walking(A, B), null);
  });
});

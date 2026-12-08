import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { instructionFor, parseOsrm, parseRouteRequest, roundCoord, straightLine } from "../src/domain/route.js";
import { OsrmRouteProvider } from "../src/infra/osrm.js";
import { PlanWalkingRoute, RouteError } from "../src/services/route.js";

const A = { lat: -9.55, lng: -35.77 };
const B = { lat: -9.556, lng: -35.776 };
const osrm = {
  code: "Ok",
  routes: [{
    distance: 900, duration: 600,
    geometry: { coordinates: [[-35.77, -9.55], [-35.773, -9.553], [-35.776, -9.556]] },
    legs: [{ steps: [
      { maneuver: { type: "depart", location: [-35.77, -9.55] }, name: "Rua A", distance: 400 },
      { maneuver: { type: "turn", modifier: "left", location: [-35.773, -9.553] }, name: "Av. B", distance: 500 },
      { maneuver: { type: "arrive", location: [-35.776, -9.556] }, name: "", distance: 0 },
    ] }],
  }],
};

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

describe("rota a pé", () => {
  it("converte a resposta do OSRM para [lat, lng] com passos em português", () => {
    const r = parseOsrm(osrm)!;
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
  it("valida o pedido e arredonda a posição", () => {
    assert.deepEqual(parseRouteRequest({ from: A, to: B }), { from: A, to: B });
    assert.equal(parseRouteRequest({ from: A }), null);
    assert.equal(parseRouteRequest({ from: { lat: 200, lng: 0 }, to: B }), null);
    assert.equal(parseRouteRequest("x"), null);
    assert.deepEqual(roundCoord({ lat: -9.556789, lng: -35.771234 }), { lat: -9.5568, lng: -35.7712 });
  });
  it("cai para a linha reta quando o provedor falha e recusa distâncias enormes", async () => {
    const failing = new PlanWalkingRoute({ walking: async () => { throw new Error("fora"); } });
    const r = await failing.execute(A, B);
    assert.equal(r.approximate, true);
    assert.deepEqual(r, straightLine(A, B));
    const empty = new PlanWalkingRoute({ walking: async () => null });
    assert.equal((await empty.execute(A, B)).approximate, true);
    await assert.rejects(failing.execute(A, { lat: -8, lng: -35 }), RouteError);
    const ok = new PlanWalkingRoute({ walking: async () => parseOsrm(osrm) });
    assert.equal((await ok.execute(A, B)).approximate, false);
  });
  it("provedor OSRM monta a URL com lng,lat e trata erro HTTP", async () => {
    let url = "";
    globalThis.fetch = (async (u: string) => { url = u; return new Response(JSON.stringify(osrm)); }) as typeof fetch;
    const p = new OsrmRouteProvider("http://osrm");
    assert.equal((await p.walking(A, B))!.distanceM, 900);
    assert.match(url, /^http:\/\/osrm\/route\/v1\/foot\/-35.77,-9.55;-35.776,-9.556\?/);
    globalThis.fetch = (async () => new Response("x", { status: 500 })) as typeof fetch;
    assert.equal(await p.walking(A, B), null);
  });
});

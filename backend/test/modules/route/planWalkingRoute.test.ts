import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseOsrm } from "../../../src/modules/route/infra/osrmResponse.js";
import { PlanWalkingRoute, RouteTooFarError } from "../../../src/modules/route/planWalkingRoute.js";
import { parseRouteRequest, roundCoord, straightLine } from "../../../src/modules/route/route.js";
import { A, B, osrmBody } from "./osrmFixture.js";

describe("rota a pé", () => {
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
    await assert.rejects(failing.execute(A, { lat: -8, lng: -35 }), RouteTooFarError);
    const ok = new PlanWalkingRoute({ walking: async () => parseOsrm(osrmBody) });
    assert.equal((await ok.execute(A, B)).approximate, false);
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { distanceMeters, parseCoords } from "../../src/shared/geo.js";
import { clampInt, parseCoordsQuery } from "../../src/shared/http/query.js";

describe("geo", () => {
  it("calcula distância e lê coordenadas", () => {
    assert.ok(Math.abs(distanceMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }) - 111_195) < 10);
    assert.deepEqual(parseCoordsQuery(new URLSearchParams("lat=-9.5&lng=-35.7")), { lat: -9.5, lng: -35.7 });
    assert.equal(parseCoordsQuery(new URLSearchParams("lat=200&lng=0")), null);
    assert.equal(parseCoordsQuery(new URLSearchParams("lat=1")), null);
    assert.equal(clampInt("999", 1, 200, 50), 200);
    assert.equal(clampInt(null, 1, 200, 50), 50);
  });
  it("lê { lat, lng } de JSON", () => {
    assert.deepEqual(parseCoords({ lat: 1, lng: 2, extra: true }), { lat: 1, lng: 2 });
    assert.equal(parseCoords({ lat: "1", lng: 2 }), null);
    assert.equal(parseCoords(null), null);
  });
});

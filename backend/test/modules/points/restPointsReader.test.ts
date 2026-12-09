import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { RestPointsReader } from "../../../src/modules/points/infra/restPointsReader.js";
import { restoreFetch } from "../../support/env.js";

afterEach(restoreFetch);

describe("leitura pública pela API REST", () => {
  it("converte a resposta REST do Firestore em pontos públicos", async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify([
          { document: { name: "projects/p/databases/(default)/documents/points/loja", fields: { name: { stringValue: "Padaria" }, status: { stringValue: "liberado" }, lat: { doubleValue: -9.5 }, lng: { doubleValue: -35.7 }, count: { integerValue: "3" }, open: { booleanValue: true }, at: { timestampValue: "2026-12-08T00:00:00Z" }, training: { mapValue: { fields: { version: { integerValue: "1" }, completedAt: { timestampValue: "2026-12-01T00:00:00Z" }, score: { integerValue: "90" }, dueAt: { nullValue: null } } } }, schedule: { arrayValue: { values: [{ mapValue: { fields: { days: { arrayValue: { values: [{ integerValue: "1" }, { integerValue: "2" }] } }, open: { stringValue: "08:00" }, close: { stringValue: "18:00" } } } }] } } } } },
          { document: { name: "projects/p/databases/(default)/documents/points/x", fields: { name: { stringValue: "X" }, status: { stringValue: "pending" }, lat: { doubleValue: 0 }, lng: { doubleValue: 0 } } } },
          { readTime: "2026-12-08T00:00:00Z" },
        ]),
      );
    const points = await new RestPointsReader().listApproved();
    assert.deepEqual(points.map((p) => p.id), ["loja"]);
    assert.deepEqual(points[0]?.training, { version: 1, completedAt: Date.parse("2026-12-01T00:00:00Z"), score: 90, dueAt: null });
    assert.deepEqual(points[0]?.schedule, [{ days: [1, 2], open: "08:00", close: "18:00" }]);
    globalThis.fetch = async () => new Response("erro", { status: 500 });
    await assert.rejects(new RestPointsReader().listApproved());
  });
});

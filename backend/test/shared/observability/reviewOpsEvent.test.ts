import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ReviewOpsEvent, OpsReviewRejectedError } from "../../../src/shared/observability/reviewOpsEvent.js";
import type { OpsReviewStatus, OpsReviewStore } from "../../../src/shared/observability/opsLog.js";

function setup(found = true) {
  const updates: { id: string; status: OpsReviewStatus; reviewer: string; at: number }[] = [];
  const store: OpsReviewStore = {
    updateReview: async (id, status, reviewer, at) => {
      updates.push({ id, status, reviewer, at });
      return found;
    },
  };
  return { updates, use: new ReviewOpsEvent(store, { now: () => 1234 }) };
}

describe("triagem do registro de operações", () => {
  it("persiste status, revisor e instante fornecidos pelo servidor", async () => {
    const t = setup();
    assert.deepEqual(await t.use.execute("admin-uid", "event-1", "under_analysis"), { updated: true });
    assert.deepEqual(t.updates, [{ id: "event-1", status: "under_analysis", reviewer: "admin-uid", at: 1234 }]);
  });

  it("recusa status e identificador fora do formato", async () => {
    const t = setup();
    await assert.rejects(t.use.execute("admin", "event/other", "reviewed"), (e) => e instanceof OpsReviewRejectedError && e.reason === "invalid");
    await assert.rejects(t.use.execute("admin", "event-1", "open"), (e) => e instanceof OpsReviewRejectedError && e.reason === "invalid");
  });

  it("indica quando o evento já não existe", async () => {
    await assert.rejects(setup(false).use.execute("admin", "event-1", "ignored"), (e) => e instanceof OpsReviewRejectedError && e.reason === "not_found");
  });
});

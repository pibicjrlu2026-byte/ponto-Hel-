import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { createServerServices, publicServices, requireServerServices, serverServices } from "../../src/app/container.js";
import { HttpError } from "../../src/shared/http/httpError.js";
import "../support/env.js";

describe("composição", () => {
  it("monta os casos de uso públicos e os do servidor", () => {
    assert.deepEqual(Object.keys(publicServices()).sort(), ["getPoint", "listPoints", "planRoute"]);
    const db = getFirestore(initializeApp({ projectId: "demo-ponto-helo" }, "teste-composicao"));
    const services = createServerServices(db, { sendEachForMulticast: async () => ({ responses: [], successCount: 0, failureCount: 0 }) });
    assert.equal(Object.keys(services).length, 37);
    assert.ok("registerAccount" in services);
    assert.ok("redeemResearcherCode" in services);
  });
  it("sem conta de serviço, as rotas privadas respondem 503 configured:false", () => {
    assert.equal(serverServices(), null);
    assert.throws(requireServerServices, (e: unknown) => e instanceof HttpError && e.status === 503 && e.extra.configured === false);
  });
});

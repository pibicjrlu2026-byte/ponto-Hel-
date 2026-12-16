import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ALERT_EXPIRES_MS, alertKeyOf, canRate, groupSentAlerts, isFinished, MAX_HISTORY_REQUESTS, type SentAlertRecord } from "../../../src/modules/alerts/history.js";
import { CreateAlerts } from "../../../src/modules/alerts/createAlerts.js";
import { CancelAlerts } from "../../../src/modules/alerts/cancelAlerts.js";
import { ListSentAlerts } from "../../../src/modules/alerts/listSentAlerts.js";
import { fixedClock, fixNearShop as fix, NOW, seededDb } from "../../support/fakes.js";

const rec = (over: Partial<SentAlertRecord> = {}): SentAlertRecord => ({
  id: "pedido_0001_loja",
  toType: "company",
  toUid: "loja",
  status: "open",
  createdAtMs: NOW - 1000,
  closedBySender: false,
  outcomeType: null,
  rating: null,
  ...over,
});

describe("histórico de alertas enviados (issue #185)", () => {
  it("a chave do pedido sai do ID do alerta, mesmo com _ na chave", () => {
    assert.equal(alertKeyOf("pedido_0001_loja", "loja"), "pedido_0001");
    assert.equal(alertKeyOf("antigo", "loja"), "antigo");
  });

  it("encerrado: pelo ponto, cancelado por ela ou expirado depois de 24 h", () => {
    assert.equal(isFinished(rec(), NOW), false);
    assert.equal(isFinished(rec({ status: "closed" }), NOW), true);
    assert.equal(isFinished(rec({ createdAtMs: NOW - ALERT_EXPIRES_MS }), NOW), true);
    assert.equal(isFinished(rec({ createdAtMs: null }), NOW), false);
  });

  it("só o atendimento do ponto é avaliado, uma vez, depois de encerrado", () => {
    assert.equal(canRate(rec({ status: "closed" }), NOW), true);
    assert.equal(canRate(rec({ status: "acknowledged" }), NOW), false);
    assert.equal(canRate(rec({ status: "closed", rating: { rating: 4, comment: null } }), NOW), false);
    assert.equal(canRate(rec({ status: "closed", toType: "contact", toUid: "bia", id: "pedido_0001_bia" }), NOW), false);
  });

  it("agrupa por pedido: ponto com andamento e só a quantidade de contatos", () => {
    const [request, ...rest] = groupSentAlerts(
      [rec({ status: "closed", closedBySender: true }), rec({ id: "pedido_0001_bia", toType: "contact", toUid: "bia", status: "closed" })],
      NOW,
    );
    assert.equal(rest.length, 0);
    assert.deepEqual(request, {
      key: "pedido_0001",
      createdAtMs: NOW - 1000,
      state: "closed",
      cancelledBySender: true,
      contacts: 1,
      point: { alertId: "pedido_0001_loja", pointId: "loja", status: "closed", outcomeType: null, rating: null, canRate: true },
    });
    assert.equal(JSON.stringify(request).includes("bia"), false, "não repete quem são os contatos");
  });

  it("estado do pedido e ordem do mais novo para o mais antigo, com teto", () => {
    const states = groupSentAlerts(
      [
        rec({ id: "a_loja", createdAtMs: NOW - 3000 }),
        rec({ id: "b_loja", createdAtMs: NOW - 2000, status: "acknowledged" }),
        rec({ id: "c_loja", createdAtMs: NOW - ALERT_EXPIRES_MS - 1 }),
      ],
      NOW,
    ).map((r) => [r.key, r.state]);
    assert.deepEqual(states, [["b", "acknowledged"], ["a", "open"], ["c", "expired"]]);
    const many = Array.from({ length: MAX_HISTORY_REQUESTS + 5 }, (_, i) => rec({ id: `k${i}_loja`, createdAtMs: NOW - i }));
    assert.equal(groupSentAlerts(many, NOW).length, MAX_HISTORY_REQUESTS);
  });

  it("ListSentAlerts devolve só os pedidos da própria pessoa", async () => {
    const db = seededDb();
    await new CreateAlerts(db, db, db, db, fixedClock).execute({ uid: "ana", key: "pedido-0001", fix: fix(), includeContacts: true, includeNearestPoint: true });
    await new CancelAlerts(db, {} as never, fixedClock).execute("ana", "pedido-0001");
    const list = new ListSentAlerts(db, fixedClock);
    const [request] = await list.execute("ana");
    assert.equal(request?.state, "closed");
    assert.equal(request?.point?.canRate, true);
    assert.deepEqual(await list.execute("bia"), []);
    db.ratings.set("pedido-0001_loja", { rating: 5, comment: "Fui bem acolhida." });
    assert.deepEqual((await list.execute("ana"))[0]?.point?.rating, { rating: 5, comment: "Fui bem acolhida." });
    assert.equal((await list.execute("ana"))[0]?.point?.canRate, false);
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { alertId, isValidAlertKey } from "../../../src/modules/alerts/alert.js";
import { notificationFor } from "../../../src/modules/alerts/notification.js";

describe("alertas", () => {
  it("valida a chave e monta ID e notificação sem localização", () => {
    assert.ok(isValidAlertKey("abc12345-x"));
    assert.ok(!isValidAlertKey("curta"));
    assert.equal(alertId("k1234567", "loja"), "k1234567_loja");
    const n = notificationFor("Ana Maria Souza", "contact");
    assert.match(n.body, /^Ana pediu ajuda/);
    assert.doesNotMatch(n.body, /-?\d+\.\d+/);
    assert.equal(n.style, "som");
    const loja = notificationFor("Ana Maria Souza", "company");
    assert.equal(loja.title, "Pedido de ajuda no seu ponto");
    assert.doesNotMatch(`${loja.title} ${loja.body}`, /Ana/);
    assert.equal(loja.style, "vibracao");
  });
});

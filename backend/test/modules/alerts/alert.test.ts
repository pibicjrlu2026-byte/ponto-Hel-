import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { alertId, isValidAlertKey } from "../../../src/modules/alerts/alert.js";
import { notificationFor } from "../../../src/modules/alerts/notification.js";

describe("alertas", () => {
  it("valida a chave e monta ID e notificação sem localização", () => {
    assert.ok(isValidAlertKey("abc12345-x"));
    assert.ok(!isValidAlertKey("curta"));
    assert.equal(alertId("k1234567", "loja"), "k1234567_loja");
    const n = notificationFor("contact");
    assert.equal(n.style, "som");
    const loja = notificationFor("company");
    assert.equal(loja.style, "vibracao");
  });
  it("push neutro na tela bloqueada: sem app, motivo, nome nem localização (issue #142)", () => {
    for (const n of [notificationFor("contact"), notificationFor("company")]) {
      const text = `${n.title} ${n.body}`;
      assert.doesNotMatch(text, /Ponto Hel|ajuda|alerta|socorro|perigo|onde ela/i);
      assert.doesNotMatch(text, /-?\d+\.\d+/);
    }
  });
});

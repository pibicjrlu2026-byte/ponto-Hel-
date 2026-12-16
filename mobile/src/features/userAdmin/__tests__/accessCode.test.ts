import { accessCodeMessage } from "../domain/accessCode";

it("mensagem de compartilhamento traz código, prazo e modo do próprio código", () => {
  const expiresAt = new Date(2026, 11, 22, 14, 37).toISOString();
  const text = accessCodeMessage({ code: "PHKSFQSM", type: "admin", expiresAt, homeUrl: "https://exemplo.test/" });
  expect(text).toBe("Código de acesso ao Ponto Helô (https://exemplo.test/):\n\nPHKSFQSM\n\nEle é de uso único, vence em 22/12/2026, 14:37 e deve ser informado no app para ativar o acesso no modo admin.");
  expect(accessCodeMessage({ code: "X", type: "researcher", expiresAt, homeUrl: "h" })).toMatch(/modo pesquisador\.$/);
});

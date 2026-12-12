import { codeProblem, CODE_NOT_SENT, confirmErrorMessage, EMAIL_VERIFICATION_REQUIRED, needsEmailVerification, sendErrorMessage } from "../domain/emailVerification";

describe("versão de teste: e-mail não trava o cadastro do ponto (por enquanto)", () => {
  it("estabelecimento sem e-mail confirmado entra direto", () => {
    expect(EMAIL_VERIFICATION_REQUIRED).toBe(false);
    expect(needsEmailVerification({ name: "P", role: "company", emailVerified: false }, false)).toBe(false);
  });
});

describe("Confirme seu e-mail (issue #181)", () => {
  it("só estabelecimento sem e-mail confirmado precisa confirmar", () => {
    expect(needsEmailVerification({ name: "P", role: "company", emailVerified: false }, false, true)).toBe(true);
    expect(needsEmailVerification({ name: "P", role: "company", emailVerified: false }, true, true)).toBe(true);
    expect(needsEmailVerification({ name: "P", role: "company", emailVerified: true }, false, true)).toBe(false);
    expect(needsEmailVerification({ name: "A", role: "user" }, false, true)).toBe(false);
    expect(needsEmailVerification(null, false, true)).toBe(false);
  });
  it("perfil antigo, sem o campo, espera o servidor antes de pedir", () => {
    expect(needsEmailVerification({ name: "P", role: "company" }, true, true)).toBe(false);
    expect(needsEmailVerification({ name: "P", role: "company" }, false, true)).toBe(true);
  });
  it("código: 6 números", () => {
    expect(codeProblem("123 456")).toBeNull();
    expect(codeProblem("12345")).not.toBeNull();
    expect(codeProblem("abcdef")).not.toBeNull();
  });
  it("sem SMTP (503) ou erro desconhecido: pede para tentar mais tarde, sem travar", () => {
    expect(sendErrorMessage({ status: 503 })).toBe(CODE_NOT_SENT);
    expect(CODE_NOT_SENT).toBe("Não deu para enviar o código agora. Tente mais tarde.");
    expect(sendErrorMessage(new Error("x"))).toBe(CODE_NOT_SENT);
    expect(sendErrorMessage({ status: 0 })).toMatch(/Sem conexão/);
    expect(sendErrorMessage({ status: 429 })).toMatch(/Aguarde/);
  });
  it("traduz os erros da confirmação", () => {
    expect(confirmErrorMessage({ status: 422 })).toMatch(/Código incorreto/);
    expect(confirmErrorMessage({ status: 410 })).toMatch(/vencido/);
    expect(confirmErrorMessage({ status: 429 })).toMatch(/Muitas tentativas/);
  });
});

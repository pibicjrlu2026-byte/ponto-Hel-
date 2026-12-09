import { createHash } from "node:crypto";
import { authErrorMessage } from "../domain/authErrors";
import { formatCpf, isValidCpf } from "../domain/cpf";
import { loginIdFromCpf } from "../domain/cpfLogin";
import { credentialsProblem, emptyCredentials } from "../domain/credentials";
import { passwordProblem } from "../domain/password";
import { CONSENT_VERSION } from "../domain/types";

const sha = async (t: string) => createHash("sha256").update(t).digest("hex");
const VALID_CPF = "529.982.247-25";

describe("CPF e senha", () => {
  it("valida CPF pelos dígitos verificadores", () => {
    expect(isValidCpf(VALID_CPF)).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf("529.982.247-24")).toBe(false);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
    expect(isValidCpf("")).toBe(false);
  });

  it("aplica a máscara de CPF enquanto digita", () => {
    expect(formatCpf("529")).toBe("529");
    expect(formatCpf("5299")).toBe("529.9");
    expect(formatCpf("5299822")).toBe("529.982.2");
    expect(formatCpf("52998224725")).toBe(VALID_CPF);
    expect(formatCpf("529.982.247-25999")).toBe(VALID_CPF);
  });

  it("deriva o login do CPF sem expor o número", async () => {
    const a = await loginIdFromCpf(VALID_CPF, sha);
    expect(a).toBe(await loginIdFromCpf("52998224725", sha));
    expect(a).toMatch(/^[0-9a-f]{40}@cpf\.pontohelo\.invalid$/);
    expect(a).not.toContain("52998224725");
    await expect(loginIdFromCpf("111.111.111-11", sha)).rejects.toThrow();
    // Mesmo valor do teste da API (backend/test/modules/passwordReset): o servidor acha a conta pelo CPF (issue #154).
    expect(a).toBe("34ef98e717ebf24227be74dc277e4e411b66d30a@cpf.pontohelo.invalid");
  });

  it("valida senha", () => {
    expect(passwordProblem("curta1")).not.toBeNull();
    expect(passwordProblem("somenteletras")).not.toBeNull();
    expect(passwordProblem("senhaboa123")).toBeNull();
  });
});

describe("formulário de entrar", () => {
  const signup = { ...emptyCredentials, mode: "signup" as const, cpf: VALID_CPF, name: "Ana", password: "senhaboa123", consent: true };

  it("no login só confere o CPF", () => {
    expect(credentialsProblem({ ...emptyCredentials, cpf: "123" })).toMatch(/CPF inválido/);
    expect(credentialsProblem({ ...emptyCredentials, cpf: VALID_CPF })).toBeNull();
  });

  it("no cadastro pede nome, senha forte e consentimento, nessa ordem", () => {
    expect(credentialsProblem(signup)).toBeNull();
    expect(credentialsProblem({ ...signup, name: " A " })).toBe("Informe seu nome.");
    expect(credentialsProblem({ ...signup, password: "fraca" })).toMatch(/pelo menos 8/);
    expect(credentialsProblem({ ...signup, consent: false })).toMatch(/concorda/);
  });

  it("traduz erros do Firebase Auth e tem versão do consentimento", () => {
    expect(authErrorMessage({ code: "auth/wrong-password" })).toBe("CPF ou senha incorretos.");
    expect(authErrorMessage({ code: "auth/email-already-in-use" })).toMatch(/Já existe/);
    expect(authErrorMessage(new Error("x"))).toMatch(/Tente de novo/);
    expect(authErrorMessage(null)).toMatch(/Tente de novo/);
    expect(CONSENT_VERSION).toMatch(/^\d{4}-\d{2}$/);
  });
});

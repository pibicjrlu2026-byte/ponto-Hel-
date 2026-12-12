import { ACCOUNT_TYPES, documentFieldLabel, emptySignUp, signInProblem, signUpProblem } from "../domain/accountTypes";
import { emailProblem } from "../domain/email";

const user = { ...emptySignUp("user"), name: "Ana", document: "529.982.247-25", password: "senhaboa123", consent: true };
const company = { ...emptySignUp("company"), name: "Padaria", document: "11.222.333/0001-81", email: "contato@padaria.com.br", password: "senhaboa123", consent: true };

describe("tipos de conta (issues #181, #183 e #187)", () => {
  it("cada tipo diz seus campos e documentos", () => {
    expect(ACCOUNT_TYPES.user.fields).toEqual(["name", "document", "password"]);
    expect(ACCOUNT_TYPES.company.fields).toEqual(["name", "document", "email", "password"]);
    expect(documentFieldLabel(ACCOUNT_TYPES.user)).toBe("CPF");
    expect(documentFieldLabel(ACCOUNT_TYPES.company)).toBe("CNPJ ou CPF");
    expect(ACCOUNT_TYPES.company.requiresVerifiedEmail).toBe(true);
    expect(ACCOUNT_TYPES.user.requiresVerifiedEmail).toBe(false);
  });

  it("usuária: nome, CPF, senha forte e consentimento, nessa ordem", () => {
    expect(signUpProblem(user)).toBeNull();
    expect(signUpProblem({ ...user, name: " A " })).toBe("Informe seu nome.");
    expect(signUpProblem({ ...user, document: "11.222.333/0001-81" })).toMatch(/CPF inválido/);
    expect(signUpProblem({ ...user, password: "fraca" })).toMatch(/pelo menos 8/);
    expect(signUpProblem({ ...user, consent: false })).toMatch(/concorda/);
  });

  it("estabelecimento: CNPJ ou CPF e e-mail obrigatório", () => {
    expect(signUpProblem(company)).toBeNull();
    expect(signUpProblem({ ...company, document: "529.982.247-25" })).toBeNull();
    expect(signUpProblem({ ...company, document: "11.222.333/0001-80" })).toMatch(/CNPJ ou CPF inválido/);
    expect(signUpProblem({ ...company, name: "" })).toBe("Informe o nome do estabelecimento.");
    expect(signUpProblem({ ...company, email: "" })).toBe("Informe um e-mail válido.");
    expect(signUpProblem({ ...company, email: "padaria@" })).toBe("Informe um e-mail válido.");
  });

  it("login aceita CPF ou CNPJ", () => {
    expect(signInProblem("529.982.247-25")).toBeNull();
    expect(signInProblem("11.222.333/0001-81")).toBeNull();
    expect(signInProblem("123")).toMatch(/CPF ou CNPJ inválido/);
  });

  it("e-mail: forma simples, sem espaços", () => {
    expect(emailProblem("  Maria@Gmail.com ")).toBeNull();
    for (const bad of ["", "maria", "maria@gmail", "ma ria@gmail.com", "a@b@c.com"]) expect(emailProblem(bad)).not.toBeNull();
  });
});

describe("documentos do Entrar por perfil", () => {
  it("usuária entra só com CPF; CNPJ só no perfil estabelecimento", () => {
    const { loginDocuments, signInProblem } = jest.requireActual("../domain/accountTypes");
    expect(loginDocuments("user")).toEqual(["cpf"]);
    expect(loginDocuments(null)).toEqual(["cpf"]);
    expect(loginDocuments("company")).toEqual(["cnpj", "cpf"]);
    expect(signInProblem("11.222.333/0001-81", loginDocuments("user"))).toMatch(/^CPF inválido/);
    expect(signInProblem("11.222.333/0001-81", loginDocuments("company"))).toBeNull();
  });
});

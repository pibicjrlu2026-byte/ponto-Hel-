import { ACCOUNT_TYPES, documentFieldLabel, emptySignUp, SIGN_UP_CHOICES, signInProblem, signUpProblem } from "../domain/accountTypes";
import { DocumentId } from "../domain/documentId";
import { emailProblem } from "../domain/email";

const user = { ...emptySignUp("user"), name: "Ana", document: "529.982.247-25", hasCode: false, password: "senhaboa123", consent: true };
const company = { ...emptySignUp("company"), name: "Padaria", document: "11.222.333/0001-81", address: "Rua A, 10, Centro", email: "contato@padaria.com.br", password: "senhaboa123", consent: true };

describe("tipos de conta (issues #181, #183 e #187)", () => {
  it("cada tipo diz seus campos e documentos", () => {
    expect(ACCOUNT_TYPES.user.fields).toEqual(["name", "document", "accessCode", "password"]);
    expect(ACCOUNT_TYPES.company.fields).toEqual(["name", "document", "address", "email", "password"]);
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
    expect(signUpProblem({ ...user, hasCode: true, accessCode: "x".repeat(41) })).toMatch(/até 40/);
  });

  it("estabelecimento: CNPJ ou CPF e e-mail obrigatório", () => {
    expect(signUpProblem(company)).toBeNull();
    expect(signUpProblem({ ...company, document: "529.982.247-25" })).toBeNull();
    expect(signUpProblem({ ...company, document: "11.222.333/0001-80" })).toMatch(/CNPJ ou CPF inválido/);
    expect(signUpProblem({ ...company, name: "" })).toBe("Informe o nome do ponto de acolhimento.");
    expect(signUpProblem({ ...company, address: " " })).toMatch(/endereço/);
    expect(signUpProblem({ ...company, email: "" })).toBe("Informe um e-mail válido.");
    expect(signUpProblem({ ...company, email: "padaria@" })).toBe("Informe um e-mail válido.");
  });

  it("login aceita CPF ou CNPJ", () => {
    expect(signInProblem("529.982.247-25")).toBeNull();
    expect(signInProblem("11.222.333/0001-81")).toBeNull();
    expect(signInProblem("123")).toMatch(/CPF ou CNPJ inválido/);
    expect(signInProblem("admin")).toMatch(/CPF ou CNPJ inválido/);
    expect(signInProblem("admin52998224725")).toMatch(/CPF ou CNPJ inválido/);
  });

  it("login permite o CPF administrativo excepcional sem permitir seu cadastro", () => {
    expect(signInProblem("111.111.111-11")).toBeNull();
    expect(DocumentId.parseForLogin("11111111111", ["cpf"])?.digits).toBe("11111111111");
    expect(DocumentId.parseForLogin("admin11111111111", ["cpf"])).toBeNull();
    expect(DocumentId.parseForLogin("22222222222", ["cpf"])).toBeNull();
    expect(DocumentId.parseForLogin("11111111111", ["cnpj"])).toBeNull();
    expect(DocumentId.parse("11111111111", ["cpf"])).toBeNull();
    expect(signUpProblem({ ...user, document: "11111111111" })).toMatch(/CPF inválido/);
  });

  it("só dois tipos de conta; pesquisadora e administração entram com código na conta de usuária", () => {
    expect(SIGN_UP_CHOICES.map((c) => c.role)).toEqual(["company", "user"]);
    expect(signUpProblem({ ...user, hasCode: null })).toMatch(/código de acesso/);
    expect(signUpProblem({ ...user, hasCode: true })).toMatch(/Digite o código/);
    expect(signUpProblem({ ...user, hasCode: true, accessCode: "AD222222" })).toBeNull();
    expect(signUpProblem({ ...company, hasCode: null })).toBeNull();
  });

  it("e-mail: forma simples, sem espaços", () => {
    expect(emailProblem("  Maria@Gmail.com ")).toBeNull();
    for (const bad of ["", "maria", "maria@gmail", "ma ria@gmail.com", "a@b@c.com"]) expect(emailProblem(bad)).not.toBeNull();
  });
});

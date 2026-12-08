import { formatCnpj, isValidCnpj } from "../domain/cnpj";
import { canEditPublicData, decisionNote, describeLocation, formFromPoint, pointFormProblem, toPointInput, type MyPoint } from "../domain/pointForm";

const here = { latitude: -9.5, longitude: -35.7 };
const form = { name: "Padaria", activity: "", address: "", phone: "", hours: "", cnpj: "11.222.333/0001-81" };
const point: MyPoint = { name: "Padaria", lat: -9.5, lng: -35.7, status: "liberado", createdAt: new Date(0), cnpj: "11222333000181" };

describe("cadastro do estabelecimento", () => {
  it("valida CNPJ", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11.222.333/0001-82")).toBe(false);
    expect(isValidCnpj("00000000000000")).toBe(false);
  });

  it("confere nome, CNPJ e localização antes de salvar", () => {
    expect(pointFormProblem(form, here)).toBeNull();
    expect(pointFormProblem({ ...form, name: "P" }, here)).toBe("Informe o nome.");
    expect(pointFormProblem({ ...form, cnpj: "123" }, here)).toBe("CNPJ inválido.");
    expect(pointFormProblem(form, null)).toMatch(/localização/);
    expect(toPointInput(form, here)).toMatchObject({ cnpj: "11222333000181", lat: -9.5, lng: -35.7 });
  });

  it("preenche o formulário e trava os dados públicos depois de aprovado", () => {
    expect(formFromPoint(null, "Nome do perfil").name).toBe("Nome do perfil");
    expect(formFromPoint(point, "x")).toMatchObject({ name: "Padaria", cnpj: "11222333000181", hours: "" });
    expect(canEditPublicData(null)).toBe(true);
    expect(canEditPublicData(point)).toBe(false);
    expect(canEditPublicData({ ...point, status: "pending" })).toBe(true);
    expect(describeLocation(null)).toMatch(/não marcada/);
    expect(describeLocation(here)).toBe("Localização marcada (-9.50000, -35.70000).");
  });
});

describe("decisão da equipe em Meu estabelecimento (issue #112)", () => {
  it("mostra o motivo só enquanto o ponto segue bloqueado", () => {
    const blocked: MyPoint = { ...point, status: "bloqueado", lastDecision: { status: "bloqueado", reason: "Falta a visita." } };
    expect(decisionNote(blocked)).toBe("Motivo: Falta a visita.");
    expect(decisionNote({ ...blocked, status: "liberado" })).toBeNull();
    expect(decisionNote({ ...point, lastDecision: { status: "liberado", reason: null } })).toBeNull();
    expect(decisionNote(null)).toBeNull();
  });
  it("formata o CNPJ para a equipe conferir", () => {
    expect(formatCnpj("11222333000181")).toBe("11.222.333/0001-81");
    expect(formatCnpj("123")).toBe("123");
  });
});

import { formatCnpj } from "@/shared/format/cnpj";
import { errorCode, locationErrorMessage, pointErrorMessage } from "../domain/pointErrors";
import {
  canEditPublicData,
  decisionNote,
  describeLocation,
  formFromPoint,
  pointFormProblem,
  saveModeFor,
  toPointInput,
  type MyPoint,
  type PointForm,
} from "../domain/pointForm";

const here = { latitude: -9.5, longitude: -35.7 };
const form: PointForm = { name: "Padaria", activity: "", address: "", phone: "", schedule: [], legacyHours: "", cnpj: "11.222.333/0001-81" };
const point: MyPoint = { name: "Padaria", lat: -9.5, lng: -35.7, status: "liberado", createdAt: new Date(0), cnpj: "11222333000181" };

describe("cadastro do estabelecimento", () => {
  it("confere cada campo antes de salvar e diz qual está errado", () => {
    expect(pointFormProblem(form, here)).toBeNull();
    expect(pointFormProblem({ ...form, name: "P" }, here)).toMatch(/nome/);
    expect(pointFormProblem({ ...form, name: "x".repeat(81) }, here)).toBe("Nome: use até 80 caracteres.");
    expect(pointFormProblem({ ...form, address: "x".repeat(161) }, here)).toBe("Endereço: use até 160 caracteres.");
    expect(pointFormProblem({ ...form, phone: "(82) 9999" }, here)).toMatch(/Telefone incompleto/);
    expect(pointFormProblem({ ...form, phone: "(82) 99999-8888" }, here)).toBeNull();
    expect(pointFormProblem({ ...form, schedule: [{ days: [], open: "08:00", close: "18:00" }] }, here)).toMatch(/Horário/);
    expect(pointFormProblem({ ...form, cnpj: "123" }, here)).toMatch(/CNPJ inválido/);
    // Estabelecimento cadastrado com CPF (comércio informal): CNPJ em branco vale.
    expect(pointFormProblem({ ...form, cnpj: "" }, here)).toBeNull();
    expect(toPointInput({ ...form, cnpj: "" }, here).cnpj).toBe("");
    expect(pointFormProblem(form, null)).toMatch(/localização/);
  });

  it("com os dados públicos travados, só confere o CNPJ", () => {
    expect(pointFormProblem({ ...form, name: "", phone: "123" }, here, false)).toBeNull();
    expect(pointFormProblem({ ...form, cnpj: "123" }, here, false)).toMatch(/CNPJ/);
  });

  it("gera o horário em texto a partir do seletor e mantém o texto antigo quando não há seletor", () => {
    const schedule = [{ days: [6], open: "08:00", close: "12:00" }, { days: [1, 2, 3, 4, 5], open: "08:00", close: "18:00" }];
    expect(toPointInput({ ...form, schedule, phone: "82999998888" }, here)).toMatchObject({
      cnpj: "11222333000181",
      phone: "(82) 99999-8888",
      hours: "Seg a Sex 8h às 18h; Sáb 8h às 12h",
      schedule: [{ days: [1, 2, 3, 4, 5] }, { days: [6] }],
      lat: -9.5,
      lng: -35.7,
    });
    expect(toPointInput({ ...form, legacyHours: " seg a sáb, 7h às 20h " }, here)).toMatchObject({ hours: "seg a sáb, 7h às 20h", schedule: null });
  });

  it("preenche o formulário com máscara e trava os dados públicos depois de aprovado", () => {
    expect(formFromPoint(null, "Nome do perfil").name).toBe("Nome do perfil");
    expect(formFromPoint({ ...point, phone: "82999998888", hours: "seg a sex" }, "x")).toMatchObject({
      name: "Padaria",
      cnpj: "11.222.333/0001-81",
      phone: "(82) 99999-8888",
      legacyHours: "seg a sex",
      schedule: [],
    });
    const schedule = [{ days: [1], open: "08:00", close: "18:00" }];
    expect(formFromPoint({ ...point, schedule, hours: "Seg 8h às 18h" }, "x")).toMatchObject({ schedule, legacyHours: "" });
    expect(canEditPublicData(null)).toBe(true);
    expect(canEditPublicData(point)).toBe(false);
    expect(canEditPublicData({ ...point, status: "pending" })).toBe(true);
    expect(describeLocation(null)).toMatch(/não marcada/);
    expect(describeLocation(here)).toBe("Localização marcada (-9.50000, -35.70000).");
  });

  it("decide criar, editar ou só o CNPJ pelo estado do servidor, igual às regras", () => {
    expect(saveModeFor(null)).toBe("create");
    expect(saveModeFor({ status: "pending" })).toBe("update");
    expect(saveModeFor({ status: "liberado" })).toBe("cnpjOnly");
    expect(saveModeFor({ status: "bloqueado" })).toBe("cnpjOnly");
  });
});

describe("mensagens de erro (issue #178)", () => {
  it("lê o código do Firestore, do tempo-limite e do modo offline", () => {
    expect(errorCode({ code: "permission-denied" })).toBe("permission-denied");
    expect(errorCode({ code: "firestore/unavailable" })).toBe("unavailable");
    expect(errorCode(new Error("timeout"))).toBe("timeout");
    expect(errorCode(new Error("Failed to get document because the client is offline."))).toBe("unavailable");
    expect(errorCode(null)).toBe("unknown");
  });
  it("dá uma mensagem que diz o que fazer", () => {
    expect(pointErrorMessage({ code: "unavailable" }, "save")).toMatch(/Sem internet/);
    expect(pointErrorMessage(new Error("timeout"), "save")).toMatch(/Salvar de novo/);
    expect(pointErrorMessage(new Error("timeout"), "load")).toMatch(/tente de novo/);
    expect(pointErrorMessage({ code: "permission-denied" }, "save")).toMatch(/equipe já tenha analisado/);
    expect(pointErrorMessage({ code: "permission-denied" }, "load")).toMatch(/conta do estabelecimento/);
    expect(pointErrorMessage({ code: "unauthenticated" }, "save")).toMatch(/Entre de novo/);
    expect(pointErrorMessage(new Error("x"), "save")).toMatch(/Não foi possível salvar agora/);
    expect(pointErrorMessage(new Error("x"), "save")).not.toBe("Não foi possível salvar.");
  });
  it("explica a falha de localização", () => {
    expect(locationErrorMessage("denied")).toMatch(/configurações/);
    expect(locationErrorMessage("unavailable")).toMatch(/GPS/);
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

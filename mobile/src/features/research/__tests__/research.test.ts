import type { Company } from "../domain/companies";
import { countCompanies, filterCompanies, formatCnpj } from "../domain/companies";
import { nextQuestionId, questionProblem, removeQuestion, replaceQuestion, type DraftModule } from "../domain/protocolDraft";

const company = (id: string, name: string, status: Company["status"], cnpj: string | null = null) =>
  ({ id, name, status, cnpj, activity: "", address: "", phone: "", hours: "", lat: 0, lng: 0, createdAt: null }) as Company;

describe("painel de auditoria: empresas", () => {
  const list = [company("a", "Farmácia Central", "liberado", "12345678000190"), company("b", "Drogaria São João", "pending"), company("c", "Loja Flor", "bloqueado", "23456789000133")];
  it("filtra por situação e busca por nome sem acento ou por CNPJ", () => {
    expect(filterCompanies(list, "pendentes", "").map((c) => c.id)).toEqual(["b"]);
    expect(filterCompanies(list, "todos", "sao joao").map((c) => c.id)).toEqual(["b"]);
    expect(filterCompanies(list, "todos", "12.345.678").map((c) => c.id)).toEqual(["a"]);
    expect(filterCompanies(list, "ativos", "loja")).toEqual([]);
    expect(countCompanies(list)).toEqual({ todos: 3, pendentes: 1, ativos: 1, bloqueados: 1 });
    expect(formatCnpj("12345678000190")).toBe("12.345.678/0001-90");
  });
});

describe("painel de auditoria: perguntas do protocolo", () => {
  const mod: DraftModule = { id: "m2", title: "Módulo 2", summary: "", content: [], questions: [{ id: "m2-q1", prompt: "P?", options: ["a", "b"], answer: 0 }] };
  it("nova pergunta ganha ID livre; editar, incluir e remover", () => {
    expect(nextQuestionId(mod)).toBe("m2-q2");
    const added = replaceQuestion([mod], "m2", { id: "m2-q2", prompt: "Q?", options: ["x", "y", "z"], answer: 2 });
    expect(added[0]!.questions).toHaveLength(2);
    const edited = replaceQuestion(added, "m2", { id: "m2-q1", prompt: "P2?", options: ["a", "b"], answer: 1 });
    expect(edited[0]!.questions[0]!.prompt).toBe("P2?");
    expect(removeQuestion(edited, "m2", "m2-q1")[0]!.questions.map((q) => q.id)).toEqual(["m2-q2"]);
  });
  it("só publica pergunta completa, com a resposta certa marcada", () => {
    expect(questionProblem({ id: "x", prompt: "", options: ["a", "b"], answer: 0 })).toMatch(/pergunta/);
    expect(questionProblem({ id: "x", prompt: "P", options: ["a", ""], answer: 0 })).toMatch(/respostas/);
    expect(questionProblem({ id: "x", prompt: "P", options: ["a", "b"], answer: 3 })).toMatch(/certa/);
    expect(questionProblem({ id: "x", prompt: "P", options: ["a", "b"], answer: 1 })).toBeNull();
  });
});

import { nextQuestionId, questionProblem, removeQuestion, replaceQuestion, type DraftModule } from "../domain/protocolDraft";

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

import { contentToText, moduleProblem, newModule, nextModuleId, protocolProblem, removeModule, replaceModule, textToContent, type DraftModule } from "../domain/protocolDraft";

const ready: DraftModule = { id: "m1", title: "Acolher", summary: "Resumo", content: ["Texto"], questions: [{ id: "m1-q1", prompt: "?", options: ["a", "b"], answer: 0 }] };

describe("editor de protocolos: módulos", () => {
  it("cria módulo com id novo e título provisório", () => {
    expect(nextModuleId([ready])).toBe("m2");
    expect(nextModuleId([ready, { ...ready, id: "m2" }, { ...ready, id: "m4" }])).toBe("m5");
    expect(newModule([ready])).toMatchObject({ id: "m2", title: "Módulo 2", questions: [] });
  });

  it("troca e apaga módulo sem mexer nos outros", () => {
    const two = [ready, newModule([ready])];
    expect(replaceModule(two, { ...two[1]!, title: "Novo" }).map((m) => m.title)).toEqual(["Acolher", "Novo"]);
    expect(removeModule(two, "m1").map((m) => m.id)).toEqual(["m2"]);
  });

  it("conteúdo: parágrafos separados por linha em branco", () => {
    expect(textToContent("Um\n\n  Dois  \n\n\nTrês")).toEqual(["Um", "Dois", "Três"]);
    expect(contentToText(["Um", "Dois"])).toBe("Um\n\nDois");
  });

  it("diz o que falta para publicar", () => {
    expect(moduleProblem(ready)).toBeNull();
    expect(moduleProblem({ ...ready, questions: [] })).toMatch(/pergunta/);
    expect(protocolProblem([])).toMatch(/módulo/);
    expect(protocolProblem([ready, { ...ready, id: "m2", summary: "" }])).toBe("Módulo 2: Escreva o resumo do módulo.");
    expect(protocolProblem([ready])).toBeNull();
  });
});

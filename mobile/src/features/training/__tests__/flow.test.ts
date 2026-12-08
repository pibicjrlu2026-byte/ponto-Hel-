import { routeForNotification } from "@/features/notifications/data/notificationRoutes";
import { initialFlow, modulesToReview, type FlowState, nextStep, progressLabel, retryFlow, selectAnswer, startFlow } from "../domain/flow";
import { protocol } from "./fixtures";

describe("passo a passo da formação", () => {
  it("vai de apresentação a conteúdo e perguntas, e só avança com tudo respondido", () => {
    let s = startFlow(initialFlow);
    expect(s).toMatchObject({ phase: "intro", moduleIndex: 0 });
    expect(progressLabel(protocol, s)).toBe("Módulo 1 de 2");
    s = nextStep(protocol, nextStep(protocol, s));
    expect(s.phase).toBe("questions");
    expect(nextStep(protocol, s)).toBe(s);
    s = nextStep(protocol, selectAnswer(s, "acolher", "q1", 1));
    expect(s).toMatchObject({ phase: "intro", moduleIndex: 1, answers: { acolher: { q1: 1 } } });
    expect(progressLabel(protocol, s)).toBe("Módulo 2 de 2");
  });

  it("no último módulo não avança (é a hora de enviar) e recomeçar limpa as respostas", () => {
    let s: FlowState = { ...initialFlow, phase: "questions", moduleIndex: 1 };
    s = selectAnswer(selectAnswer(s, "sigilo", "q2", 0), "sigilo", "q3", 1);
    expect(nextStep(protocol, s)).toBe(s);
    expect(retryFlow()).toEqual({ phase: "intro", moduleIndex: 0, answers: {}, result: null });
  });

  it("aponta os módulos para rever sem dizer as respostas", () => {
    const result = { passed: false, score: 67, threshold: 80, alreadyCompleted: false, training: null, modules: [
      { moduleId: "acolher", correct: 1, total: 1 },
      { moduleId: "sigilo", correct: 1, total: 2 },
    ] };
    expect(modulesToReview(protocol, result)).toEqual(["Sigilo"]);
  });

  it("o push da formação abre /formacao", () => {
    expect(routeForNotification({ type: "training", version: "2" })).toBe("/formacao");
    expect(routeForNotification({ type: "alert", alertId: "x" })).toBe("/alertas");
    expect(routeForNotification({ type: "outro" })).toBeNull();
    expect(routeForNotification(undefined)).toBeNull();
  });
});

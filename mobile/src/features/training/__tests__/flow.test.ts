import { routeForNotification } from "@/features/notifications/data/notificationRoutes";
import {
  advance,
  applyFeedback,
  buildSteps,
  canContinue,
  firstTryCount,
  firstTrySummary,
  hasProgress,
  initialFlow,
  isLastStep,
  moduleEndingHere,
  modulesToReview,
  progressOf,
  selectOption,
  startFlow,
  XP_PER_CORRECT,
} from "../domain/flow";
import { protocol } from "./fixtures";

describe("formação em formato de jogo", () => {
  it("monta lição + perguntas por módulo", () => {
    expect(buildSteps(protocol).map((s) => (s.kind === "lesson" ? `L${s.moduleIndex}` : `Q${s.moduleIndex}.${s.questionIndex}`))).toEqual([
      "L0",
      "Q0.0",
      "L1",
      "Q1.0",
      "Q1.1",
    ]);
  });

  it("acerto: soma pontos, sequência e progresso; só segue depois de verificar", () => {
    let s = advance(startFlow(protocol));
    expect(canContinue(s)).toBe(false);
    s = selectOption(s, 1);
    s = applyFeedback(protocol, s, { correct: true, answer: 1 });
    expect(s).toMatchObject({ xp: XP_PER_CORRECT, streak: 1, answers: { acolher: { q1: 1 } } });
    expect(selectOption(s, 0)).toBe(s);
    expect(progressOf(s)).toBeCloseTo(2 / 5);
    expect(moduleEndingHere(protocol, s)).toBe("acolher");
    s = advance(s);
    expect(s).toMatchObject({ index: 2, selected: null, feedback: null });
  });

  it("erro: guarda a 1ª resposta, zera a sequência e repete a pergunta no fim do módulo, sem pontos", () => {
    let s = advance(startFlow(protocol));
    s = applyFeedback(protocol, selectOption(s, 0), { correct: false, answer: 1 });
    expect(s.steps).toHaveLength(6);
    expect(s.steps[2]).toEqual({ kind: "question", moduleIndex: 0, questionIndex: 0, retry: true });
    expect(moduleEndingHere(protocol, s)).toBeNull();
    s = advance(s);
    s = applyFeedback(protocol, selectOption(s, 1), { correct: true, answer: 1 });
    expect(s).toMatchObject({ xp: 0, answers: { acolher: { q1: 0 } }, steps: expect.any(Array) });
    expect(s.steps).toHaveLength(6);
  });

  it("sem conexão: registra a resposta sem corrigir e não repete", () => {
    let s = advance(startFlow(protocol));
    s = applyFeedback(protocol, selectOption(s, 1), { correct: null, answer: null });
    expect(s).toMatchObject({ xp: 0, streak: 0, answers: { acolher: { q1: 1 } } });
    expect(s.steps).toHaveLength(5);
    expect(canContinue(s)).toBe(true);
  });

  it("no último passo não avança (é a hora de enviar)", () => {
    const s = { ...startFlow(protocol), index: 4, feedback: { correct: true, answer: 0 } };
    expect(isLastStep(s)).toBe(true);
    expect(advance(s)).toBe(s);
    expect(progressOf({ ...s, phase: "result" as const })).toBe(1);
  });

  it("aponta os módulos para rever e conta os acertos de primeira", () => {
    const result = { passed: false, score: 67, threshold: 80, alreadyCompleted: false, training: null, modules: [
      { moduleId: "acolher", correct: 1, total: 1 },
      { moduleId: "sigilo", correct: 1, total: 2 },
    ] };
    expect(modulesToReview(protocol, result)).toEqual(["Sigilo"]);
    expect(firstTryCount(result)).toEqual({ correct: 2, total: 3 });
  });

  it("conta os acertos de primeira no aparelho, sem contar a repetição nem o que não foi corrigido", () => {
    let s = advance(startFlow(protocol));
    s = applyFeedback(protocol, selectOption(s, 0), { correct: false, answer: 1 });
    s = advance(advance(s));
    s = applyFeedback(protocol, selectOption(s, 1), { correct: true, answer: 1 });
    expect(s.firstTry).toEqual({ correct: 0, total: 1 });
    s = advance(advance(s));
    s = applyFeedback(protocol, selectOption(s, 0), { correct: true, answer: 0 });
    s = advance(s);
    s = applyFeedback(protocol, selectOption(s, 0), { correct: null, answer: null });
    expect(s.firstTry).toEqual({ correct: 1, total: 2 });
  });

  it("\"De primeira\": usa o servidor quando ele corrige e o aparelho ao rever uma formação concluída", () => {
    const base = { passed: true, score: 100, threshold: 80, training: null };
    const flow = { ...startFlow(protocol), firstTry: { correct: 2, total: 3 } };
    const graded = { ...base, alreadyCompleted: false, modules: [{ moduleId: "acolher", correct: 1, total: 1 }] };
    expect(firstTrySummary(flow, graded)).toEqual({ correct: 1, total: 1 });
    const review = { ...base, alreadyCompleted: true, modules: [] };
    expect(firstTrySummary(flow, review)).toEqual({ correct: 2, total: 3 });
    expect(firstTrySummary(startFlow(protocol), review)).toBeNull();
  });

  it("só pede confirmação para sair quando há progresso no jogo", () => {
    expect(hasProgress(initialFlow)).toBe(false);
    const s = startFlow(protocol);
    expect(hasProgress(s)).toBe(false);
    expect(hasProgress(advance(s))).toBe(true);
    expect(hasProgress({ ...advance(s), phase: "result" as const })).toBe(false);
  });

  it("o push da formação abre /formacao", () => {
    expect(routeForNotification({ type: "training", version: "2" })).toBe("/formacao");
    expect(routeForNotification({ type: "alert", alertId: "x" })).toBe("/alertas");
    expect(routeForNotification({ type: "outro" })).toBeNull();
    expect(routeForNotification(undefined)).toBeNull();
  });
});

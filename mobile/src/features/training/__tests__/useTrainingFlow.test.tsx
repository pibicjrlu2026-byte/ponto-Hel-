import { act } from "react";
import { createRoot } from "test-renderer";
import { ApiError } from "@/shared/api/client";
import type { TrainingRepository } from "../data/trainingRepository";
import { forgetRunningFlow, useTrainingFlow } from "../hooks/useTrainingFlow";
import { protocol, view } from "./fixtures";

jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));

type Flow = ReturnType<typeof useTrainingFlow>;

const mounted: { unmount(): void }[] = [];
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => mounted.splice(0).forEach((r) => r.unmount()));
  jest.useRealTimers();
});

function fakeRepo(overrides: Partial<TrainingRepository> = {}): jest.Mocked<TrainingRepository> {
  const key: Record<string, number> = { q1: 1, q2: 0, q3: 1 };
  return {
    load: jest.fn(async () => view),
    progress: jest.fn(async () => undefined),
    check: jest.fn(async (_r: unknown, _m: string, q: string, option: number) => ({ correct: key[q] === option, answer: key[q] ?? 0 })),
    submit: jest.fn(async () => ({ passed: true, score: 100, threshold: 80, modules: [], alreadyCompleted: false, training: null })),
    ...overrides,
  } as jest.Mocked<TrainingRepository>;
}

async function mount(repo: TrainingRepository, uid?: string) {
  const ref: { current: Flow | null } = { current: null };
  function Harness() {
    ref.current = useTrainingFlow(repo, uid ?? null);
    return null;
  }
  const root = createRoot();
  mounted.push(root);
  await act(async () => root.render(<Harness />));
  const flow = () => ref.current!;
  const run = async (fn: (f: Flow) => unknown) => act(async () => void (await fn(flow())));
  return { flow, run };
}

/** Responde uma pergunta: escolhe, verifica e espera a trava de toque. */
async function answer(run: (fn: (f: Flow) => unknown) => Promise<void>, option: number) {
  await run((f) => f.choose(option));
  await run((f) => f.check());
  await act(async () => void jest.advanceTimersByTime(500));
}

async function playAll(run: (fn: (f: Flow) => unknown) => Promise<void>) {
  await run((f) => f.start());
  await run((f) => f.next()); // lição 1
  await answer(run, 1); // q1 certa
  await run((f) => f.next());
  await run((f) => f.next()); // lição 2
  await answer(run, 0); // q2 certa
  await run((f) => f.next());
  await answer(run, 1); // q3 certa
}

describe("useTrainingFlow", () => {
  it("corrige na hora, registra início e módulos, envia e mostra o resultado", async () => {
    const repo = fakeRepo();
    const { flow, run } = await mount(repo);
    expect(flow().protocol).toEqual(protocol);
    await playAll(run);
    expect(flow().flow).toMatchObject({ xp: 30, bestStreak: 3 });
    await run((f) => f.next());
    expect(repo.progress.mock.calls).toEqual([[{ version: 2 }, undefined], [{ version: 2 }, "acolher"], [{ version: 2 }, "sigilo"]]);
    expect(repo.check).toHaveBeenCalledWith({ version: 2 }, "acolher", "q1", 1);
    expect(repo.submit).toHaveBeenCalledWith({ version: 2 }, { acolher: { q1: 1 }, sigilo: { q2: 0, q3: 1 } });
    expect(flow().flow.phase).toBe("result");
    expect(flow().flow.result?.passed).toBe(true);
  });

  it("errou: mostra a certa, repete a pergunta e envia a primeira resposta", async () => {
    const repo = fakeRepo();
    const { flow, run } = await mount(repo);
    await run((f) => f.start());
    await run((f) => f.next());
    await answer(run, 0);
    expect(flow().flow.feedback).toEqual({ correct: false, answer: 1 });
    await run((f) => f.next());
    expect(flow().step).toMatchObject({ kind: "question", retry: true });
    await answer(run, 1);
    expect(flow().flow.answers.acolher).toEqual({ q1: 0 });
  });

  it("não segue sem verificar e não quebra se a correção ou o progresso falharem", async () => {
    const repo = fakeRepo({
      progress: jest.fn(async () => Promise.reject(new Error("offline"))),
      check: jest.fn(async () => Promise.reject(new Error("offline"))),
    });
    const { flow, run } = await mount(repo);
    await run((f) => f.start());
    await run((f) => f.next());
    await run((f) => f.next());
    expect(flow().flow.index).toBe(1);
    await answer(run, 1);
    expect(flow().flow.feedback).toEqual({ correct: null, answer: null });
    await run((f) => f.next());
    expect(flow().flow.index).toBe(2);
  });

  it("protocolo mudou (409): recarrega e volta ao começo", async () => {
    const repo = fakeRepo({ submit: jest.fn(async () => Promise.reject(new ApiError(409, "versão mudou"))) });
    const { flow, run } = await mount(repo);
    await playAll(run);
    await run((f) => f.next());
    expect(repo.load).toHaveBeenCalledTimes(2);
    expect(flow().flow.phase).toBe("overview");
    expect(flow().notice).toMatch(/atualizado/);
  });

  it("outros erros mantêm as respostas e mostram a mensagem", async () => {
    const repo = fakeRepo({ submit: jest.fn(async () => Promise.reject(new ApiError(429, "Muitas tentativas. Aguarde um pouco."))) });
    const { flow, run } = await mount(repo);
    await playAll(run);
    await run((f) => f.next());
    expect(flow().error).toBe("Muitas tentativas. Aguarde um pouco.");
    expect(flow().flow.answers.sigilo).toEqual({ q2: 0, q3: 1 });
    await run((f) => f.retry());
    expect(flow().flow).toMatchObject({ phase: "playing", index: 0, answers: {} });
  });

  it("mostra erro de carregamento", async () => {
    const { flow } = await mount(fakeRepo({ load: jest.fn(async () => Promise.reject(new Error("x"))) }));
    expect(flow().viewState.status).toBe("error");
  });

  it("vários protocolos: mostra a lista, envia o escolhido e volta à lista atualizada", async () => {
    const item = (id: string) => ({ protocol: { ...protocol, id, name: id }, pending: true, completed: null });
    const repo = fakeRepo({ load: jest.fn(async () => ({ ...view, protocols: [item("padrao"), item("p-1")] })) });
    const { flow, run } = await mount(repo);
    expect([flow().protocol, flow().items.length]).toEqual([null, 2]);
    await run((f) => f.open("p-1"));
    await playAll(run);
    await run((f) => f.next());
    expect(repo.submit).toHaveBeenCalledWith({ protocolId: "p-1", version: 2 }, expect.anything());
    await run((f) => f.backToList());
    expect([flow().protocol, flow().flow.phase]).toEqual([null, "overview"]);
    expect(repo.load).toHaveBeenCalledTimes(2);
  });

  it("trocar de aba no meio continua na mesma pergunta; sair de propósito recomeça", async () => {
    forgetRunningFlow();
    const first = await mount(fakeRepo(), "ponto");
    await first.run((f) => f.start());
    await first.run((f) => f.next());
    await answer(first.run, 1);
    const before = first.flow().flow;
    act(() => mounted.splice(0).forEach((r) => r.unmount()));
    const second = await mount(fakeRepo(), "ponto");
    expect(second.flow().flow).toEqual(before);
    const other = await mount(fakeRepo(), "outra-conta");
    expect(other.flow().flow.phase).toBe("overview");
    await second.run((f) => f.abandon());
    expect((await mount(fakeRepo(), "ponto")).flow().flow.phase).toBe("overview");
  });
});

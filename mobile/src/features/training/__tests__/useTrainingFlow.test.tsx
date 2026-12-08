import { act } from "react";
import { createRoot } from "test-renderer";
import { ApiError } from "@/shared/api/client";
import type { TrainingRepository } from "../data/trainingRepository";
import { useTrainingFlow } from "../hooks/useTrainingFlow";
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
  return {
    load: jest.fn(async () => view),
    progress: jest.fn(async () => undefined),
    submit: jest.fn(async () => ({ passed: true, score: 100, threshold: 80, modules: [], alreadyCompleted: false, training: null })),
    ...overrides,
  } as jest.Mocked<TrainingRepository>;
}

async function mount(repo: TrainingRepository) {
  const ref: { current: Flow | null } = { current: null };
  function Harness() {
    ref.current = useTrainingFlow(repo);
    return null;
  }
  const root = createRoot();
  mounted.push(root);
  await act(async () => root.render(<Harness />));
  const flow = () => ref.current!;
  const run = async (fn: (f: Flow) => unknown) => act(async () => void (await fn(flow())));
  return { flow, run };
}

async function answerAll(run: (fn: (f: Flow) => unknown) => Promise<void>) {
  await run((f) => f.start());
  await run((f) => f.next());
  await run((f) => f.next());
  await run((f) => f.choose("q1", 1));
  await run((f) => f.next());
  await run((f) => f.next());
  await run((f) => f.next());
  await run((f) => f.choose("q2", 0));
  await run((f) => f.choose("q3", 1));
}

describe("useTrainingFlow", () => {
  it("registra início e módulos, envia as respostas e mostra o resultado", async () => {
    const repo = fakeRepo();
    const { flow, run } = await mount(repo);
    expect(flow().protocol).toEqual(protocol);
    await answerAll(run);
    expect(flow().atSubmit).toBe(true);
    expect(flow().canAdvance).toBe(true);
    await run((f) => f.submit());
    expect(repo.progress.mock.calls).toEqual([[2, undefined], [2, "acolher"], [2, "sigilo"]]);
    expect(repo.submit).toHaveBeenCalledWith(2, { acolher: { q1: 1 }, sigilo: { q2: 0, q3: 1 } });
    expect(flow().flow.phase).toBe("result");
    expect(flow().flow.result?.passed).toBe(true);
  });

  it("não avança sem responder e não quebra se o registro de progresso falhar", async () => {
    const repo = fakeRepo({ progress: jest.fn(async () => Promise.reject(new Error("offline"))) });
    const { flow, run } = await mount(repo);
    await run((f) => f.start());
    await run((f) => f.next());
    await run((f) => f.next());
    expect(flow().canAdvance).toBe(false);
    await run((f) => f.next());
    expect(flow().flow).toMatchObject({ phase: "questions", moduleIndex: 0 });
  });

  it("protocolo mudou (409): recarrega e volta ao começo", async () => {
    const repo = fakeRepo({ submit: jest.fn(async () => Promise.reject(new ApiError(409, "versão mudou"))) });
    const { flow, run } = await mount(repo);
    await answerAll(run);
    await run((f) => f.submit());
    expect(repo.load).toHaveBeenCalledTimes(2);
    expect(flow().flow.phase).toBe("overview");
    expect(flow().notice).toMatch(/atualizado/);
  });

  it("outros erros mantêm as respostas e mostram a mensagem", async () => {
    const repo = fakeRepo({ submit: jest.fn(async () => Promise.reject(new ApiError(429, "Muitas tentativas. Aguarde um pouco."))) });
    const { flow, run } = await mount(repo);
    await answerAll(run);
    await run((f) => f.submit());
    expect(flow().error).toBe("Muitas tentativas. Aguarde um pouco.");
    expect(flow().flow.answers.sigilo).toEqual({ q2: 0, q3: 1 });
    await run((f) => f.retry());
    expect(flow().flow).toMatchObject({ phase: "intro", answers: {} });
  });

  it("mostra erro de carregamento", async () => {
    const { flow } = await mount(fakeRepo({ load: jest.fn(async () => Promise.reject(new Error("x"))) }));
    expect(flow().viewState.status).toBe("error");
  });
});

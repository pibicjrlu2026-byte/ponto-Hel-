import { act } from "react";
import { createRoot, type TestInstance } from "test-renderer";
import { LESSON_PAUSE_MS } from "../components/DisguiseLessons";
import { DisguiseSetup } from "../components/DisguiseSetup";
import { DISGUISE_LESSONS } from "../domain/disguiseHelp";
import { createLockService } from "../domain/lockService";
import { createSensitiveAccess } from "../domain/sensitiveAccess";
import { LockServiceContext } from "../hooks/LockServiceContext";
import { fakeCodeStore } from "./fixtures";

jest.mock("react-native-safe-area-context", () => {
  const { View } = jest.requireActual("react-native");
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

function textOf(node: TestInstance): string {
  return node.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("");
}

const mounted: { unmount(): void }[] = [];
afterEach(() => act(() => mounted.splice(0).forEach((r) => r.unmount())));

async function mount(props: { changing?: boolean } = {}) {
  const store = fakeCodeStore({ configured: false });
  const lock = createLockService(store, createSensitiveAccess());
  const onDone = jest.fn();
  const root = createRoot({ textComponentTypes: ["Text"] });
  mounted.push(root);
  await act(async () =>
    root.render(
      <LockServiceContext.Provider value={lock}>
        <DisguiseSetup onDone={onDone} {...props} />
      </LockServiceContext.Provider>,
    ),
  );
  const texts = () => root.container.queryAll((n) => n.type === "Text").map(textOf);
  const press = (id: string) =>
    act(async () => {
      const node = root.container.queryAll((n) => n.props.testID === id && typeof n.props.onClick === "function")[0];
      if (!node) throw new Error(`sem ${id}: ${texts().join(" | ")}`);
      await node.props.onClick({ nativeEvent: {} });
    });
  const type = async (keys: string) => {
    for (const k of keys) await press(k === "=" ? "calc-key-equals" : `calc-key-${k}`);
  };
  return { root, store, onDone, texts, press, type };
}

const keyC = (r: ReturnType<typeof createRoot>) => r.container.queryAll((n) => n.props.testID === "lesson-hold-c" && typeof n.props.onResponderGrant === "function")[0]!;
const touch = () => ({
  persist: () => undefined,
  currentTarget: { measure: () => undefined },
  nativeEvent: { locationX: 0, locationY: 0, pageX: 0, pageY: 0, timestamp: Date.now(), touches: [], changedTouches: [] },
});

describe("primeiro código do disfarce em 3 fases, aprendendo com a ação", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("só sai de cada lição depois de fazer a ação: tocar no botão da calculadora e segurar o C", async () => {
    const { root, store, onDone, texts, press, type } = await mount();
    expect(texts()).toContain("Crie seu código");
    await type("2580=");
    expect(texts()).toContain("Repita o código");
    await type("2580=");
    expect(store.save).toHaveBeenCalledWith("2580");

    // Fase 2: sem botão "Próximo"; esperar não adianta.
    expect(texts()).toContain(DISGUISE_LESSONS[0]!.title);
    expect(texts().join(" ")).toContain("Código salvo: 2580");
    await act(async () => jest.advanceTimersByTime(10_000));
    expect(texts()).toContain(DISGUISE_LESSONS[0]!.text);
    await press("lesson-quick-exit");
    expect(texts()).toContain(DISGUISE_LESSONS[0]!.done);
    await act(async () => jest.advanceTimersByTime(LESSON_PAUSE_MS));

    // Fase 3: depois do código definido; soltar antes não conta, segurar 3 s conclui.
    expect(texts()).toContain(DISGUISE_LESSONS[1]!.title);
    await act(async () => jest.advanceTimersByTime(10_000));
    expect(onDone).not.toHaveBeenCalled();
    // Soltar com 1 s não conclui.
    await act(async () => keyC(root).props.onResponderGrant(touch()));
    await act(async () => jest.advanceTimersByTime(1000));
    await act(async () => keyC(root).props.onResponderRelease(touch()));
    expect(texts()).toContain("Segure mais um pouco.");
    expect(texts()).not.toContain(DISGUISE_LESSONS[1]!.done);
    // Segurar 3 s conclui.
    await act(async () => keyC(root).props.onResponderGrant(touch()));
    await act(async () => jest.advanceTimersByTime(3000));
    expect(texts()).toContain(DISGUISE_LESSONS[1]!.done);
    expect(store.reset).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(LESSON_PAUSE_MS));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("trocar o código não repete as lições", async () => {
    const { onDone, texts, type } = await mount({ changing: true });
    await type("4821=");
    await type("7319=");
    await type("7319=");
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(texts()).not.toContain(DISGUISE_LESSONS[0]!.title);
  });
});

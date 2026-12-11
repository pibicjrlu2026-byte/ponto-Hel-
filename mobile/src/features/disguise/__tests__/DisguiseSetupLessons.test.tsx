import { act } from "react";
import { createRoot, type TestInstance } from "test-renderer";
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
  return { store, onDone, texts, press, type };
}

describe("primeiro código do disfarce em 3 fases", () => {
  it("cria o código, ensina a esconder o app e o que fazer se esquecer, e só então termina", async () => {
    const { store, onDone, texts, press, type } = await mount();
    expect(texts()).toContain("Crie seu código");
    await type("2580=");
    expect(texts()).toContain("Repita o código");
    await type("2580=");
    expect(store.save).toHaveBeenCalledWith("2580");

    expect(texts()).toContain(DISGUISE_LESSONS[0]!.title);
    expect(texts().join(" ")).toContain("Código salvo: 2580");
    expect(onDone).not.toHaveBeenCalled();
    await press("disguise-lesson-next");

    expect(texts()).toContain("Esqueceu o código?");
    expect(texts().join(" ")).toMatch(/Segure o C por 3 segundos/);
    await press("disguise-lesson-next");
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

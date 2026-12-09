import { act } from "react";
import { createRoot } from "test-renderer";
import type { DisguiseCodeStore } from "../domain/codeStore";
import { createLockService } from "../domain/lockService";
import { createSensitiveAccess } from "../domain/sensitiveAccess";
import { useCalculatorUnlock } from "../hooks/useCalculatorUnlock";
import { fakeCodeStore } from "./fixtures";

jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));

type Api = ReturnType<typeof useCalculatorUnlock>;

const mounted: { unmount(): void }[] = [];
afterEach(() => act(() => mounted.splice(0).forEach((r) => r.unmount())));

async function mount(store: DisguiseCodeStore, access = createSensitiveAccess()) {
  const onUnlock = jest.fn();
  const dial = jest.fn();
  const lock = createLockService(store, access);
  const api: { current: Api | null } = { current: null };
  function Harness() {
    api.current = useCalculatorUnlock(onUnlock, { lock, dial });
    return null;
  }
  const root = createRoot();
  mounted.push(root);
  await act(async () => root.render(<Harness />));
  const type = async (keys: string) => {
    for (const k of keys) await act(async () => api.current!.onKey(k));
  };
  return { api, onUnlock, dial, type };
}

describe("calculadora travada", () => {
  it('abre o app com o código e "=" e já vale para contatos e alertas (issue #180)', async () => {
    const access = createSensitiveAccess();
    const { onUnlock, type, api } = await mount(fakeCodeStore({ code: "4821" }), access);
    await type("4821=");
    expect(onUnlock).toHaveBeenCalledTimes(1);
    expect(api.current!.display).toBe("0");
    expect(access.needsCode()).toBe(false);
  });

  it("conta errada só mostra o resultado", async () => {
    const access = createSensitiveAccess();
    const { onUnlock, type, api } = await mount(fakeCodeStore({ code: "4821" }), access);
    await type("12+34=");
    expect(onUnlock).not.toHaveBeenCalled();
    expect(api.current!.display).toBe("46");
    expect(access.needsCode()).toBe(true);
  });

  it('190 ou 180 e "=" abre o discador sem conferir código nem mudar o visor (issue #145)', async () => {
    const store = fakeCodeStore({ code: "4821" });
    const { dial, type, api, onUnlock } = await mount(store);
    await type("190=");
    expect(dial).toHaveBeenLastCalledWith("190");
    expect(api.current!.display).toBe("190");
    await type("C180=");
    expect(dial).toHaveBeenLastCalledWith("180");
    expect(store.check).not.toHaveBeenCalled();
    expect(onUnlock).not.toHaveBeenCalled();
  });
});

import { act } from "react";
import { createRoot } from "test-renderer";
import type { DisguiseCodeStore } from "../data/codeVault";
import { useCalculatorUnlock } from "../hooks/useCalculatorUnlock";

type Api = ReturnType<typeof useCalculatorUnlock>;

function fakeStore(code: string): DisguiseCodeStore {
  return {
    isConfigured: async () => true,
    save: async () => undefined,
    check: jest.fn(async (typed: string) => (typed === code ? { ok: true as const } : { ok: false as const, waitMs: 0 })),
    hasDuress: async () => false,
    saveDuress: async () => undefined,
    clearDuress: async () => undefined,
    reset: async () => undefined,
  };
}

const mounted: { unmount(): void }[] = [];
afterEach(() => act(() => mounted.splice(0).forEach((r) => r.unmount())));

async function mount(store: DisguiseCodeStore) {
  const onUnlock = jest.fn();
  const dial = jest.fn();
  const api: { current: Api | null } = { current: null };
  function Harness() {
    api.current = useCalculatorUnlock(onUnlock, { store, dial });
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
  it('abre o app com o código e "="', async () => {
    const { onUnlock, type, api } = await mount(fakeStore("4821"));
    await type("4821=");
    expect(onUnlock).toHaveBeenCalledTimes(1);
    expect(api.current!.display).toBe("0");
  });

  it("conta errada só mostra o resultado", async () => {
    const { onUnlock, type, api } = await mount(fakeStore("4821"));
    await type("12+34=");
    expect(onUnlock).not.toHaveBeenCalled();
    expect(api.current!.display).toBe("46");
  });

  it('190 ou 180 e "=" abre o discador sem conferir código nem mudar o visor (issue #145)', async () => {
    const store = fakeStore("4821");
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

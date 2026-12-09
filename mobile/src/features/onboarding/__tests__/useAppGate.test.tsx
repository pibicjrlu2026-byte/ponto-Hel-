import { act } from "react";
import { createRoot } from "test-renderer";
import { fakeCodeStore } from "@/features/disguise/__tests__/fixtures";
import { createLockService } from "@/features/disguise/domain/lockService";
import { createSensitiveAccess } from "@/features/disguise/domain/sensitiveAccess";
import type { AppModeStore } from "../data/appModeStore";
import type { AppMode } from "../domain/appMode";
import { useAppGate } from "../hooks/useAppGate";

jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));

type Api = ReturnType<typeof useAppGate>;

const mounted: { unmount(): void }[] = [];
afterEach(() => act(() => mounted.splice(0).forEach((r) => r.unmount())));

async function mount(stored: AppMode | null, configured: boolean) {
  const modes: AppModeStore = { get: async () => stored, set: async () => undefined, clear: async () => undefined };
  const access = createSensitiveAccess();
  const lock = createLockService(fakeCodeStore({ configured }), access);
  const api: { current: Api | null } = { current: null };
  function Harness() {
    api.current = useAppGate(modes, lock);
    return null;
  }
  const root = createRoot();
  mounted.push(root);
  await act(async () => root.render(<Harness />));
  return { api, access };
}

describe("código digitado duas vezes na criação e uma terceira para entrar (issue #180)", () => {
  it("depois de criar o código vai para a calculadora com a dica, não abre o app", async () => {
    const { api } = await mount("user", false);
    expect(api.current!.gate).toBe("setup");
    act(() => api.current!.codeSaved());
    expect(api.current!.gate).toBe("locked");
    expect(api.current!.firstUnlock).toBe(true);
    act(() => api.current!.open());
    expect(api.current!.gate).toBe("open");
    expect(api.current!.firstUnlock).toBe(false);
  });

  it("trocar o código com o app aberto tranca e tira a confirmação recente", async () => {
    const { api, access } = await mount("user", true);
    act(() => api.current!.open());
    access.confirm();
    act(() => api.current!.codeSaved());
    expect(api.current!.gate).toBe("locked");
    expect(api.current!.firstUnlock).toBe(true);
    expect(access.needsCode()).toBe(true);
  });

  it("recomeço com a conta leva à criação e depois à calculadora", async () => {
    const { api } = await mount("user", true);
    act(() => api.current!.restart());
    expect(api.current!.gate).toBe("setup");
    act(() => api.current!.codeSaved());
    expect(api.current!.gate).toBe("locked");
  });
});

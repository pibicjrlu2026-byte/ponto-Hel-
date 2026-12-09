import { act } from "react";
import { createRoot } from "test-renderer";
import { SameCodeError, type DisguiseCodeStore } from "../domain/codeStore";
import { createLockService } from "../domain/lockService";
import { createSensitiveAccess } from "../domain/sensitiveAccess";
import { sameCodeFailed, type SetupPurpose } from "../domain/setupMachine";
import { useDisguiseSetup } from "../hooks/useDisguiseSetup";

type Api = ReturnType<typeof useDisguiseSetup>;

const store = (): DisguiseCodeStore => ({
  isConfigured: async () => true,
  save: jest.fn(async () => undefined),
  check: async (c: string) => (c === "4821" ? { ok: true as const } : { ok: false as const, waitMs: 0 }),
  hasDuress: async () => false,
  saveDuress: jest.fn(async (c: string) => {
    if (c === "4821") throw new SameCodeError();
  }),
  clearDuress: async () => undefined,
  reset: async () => undefined,
});

const mounted: { unmount(): void }[] = [];
afterEach(() => act(() => mounted.splice(0).forEach((r) => r.unmount())));

async function mount(purpose: SetupPurpose, s: DisguiseCodeStore, access = createSensitiveAccess()) {
  const onDone = jest.fn();
  const lock = createLockService(s, access);
  const api: { current: Api | null } = { current: null };
  function Harness() {
    api.current = useDisguiseSetup(true, onDone, purpose, lock);
    return null;
  }
  const root = createRoot();
  mounted.push(root);
  await act(async () => root.render(<Harness />));
  const type = async (keys: string) => {
    for (const k of keys) await act(async () => api.current!.onKey(k));
  };
  return { api, onDone, type };
}

describe("código de coação (issue #141)", () => {
  it("confere o código atual e salva o de coação", async () => {
    const s = store();
    const { onDone, type } = await mount("duress", s);
    await type("4821=7395=7395=");
    expect(s.saveDuress).toHaveBeenCalledWith("7395");
    expect(s.save).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalled();
  });

  it("criar o código principal salva sem destrancar (issue #180)", async () => {
    const s = store();
    const access = createSensitiveAccess();
    const { onDone, type } = await mount("main", s, access);
    await type("4821=2580=2580=");
    expect(s.save).toHaveBeenCalledWith("2580");
    expect(onDone).toHaveBeenCalled();
    expect(access.needsCode()).toBe(true);
  });

  it("mensagens claras quando os dois códigos são iguais", () => {
    expect(sameCodeFailed("main")).toMatchObject({ step: "create", error: expect.stringMatching(/coação/) });
    expect(sameCodeFailed("duress")).toMatchObject({ step: "create", error: expect.stringMatching(/abre o app/) });
  });

  it("recusa um código de coação igual ao principal", async () => {
    const s = store();
    const { onDone, type, api } = await mount("duress", s);
    await type("4821=4821=4821=");
    expect(onDone).not.toHaveBeenCalled();
    expect(api.current!.state).toMatchObject({ step: "create", error: expect.stringMatching(/abre o app/) });
  });
});

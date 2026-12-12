import { act } from "react";
import { Text } from "react-native";
import { createRoot, type TestInstance } from "test-renderer";
import { AppModeContext } from "@/features/onboarding/hooks/AppModeContext";
import type { AppMode } from "@/features/onboarding/domain/appMode";
import { SensitiveGate } from "../components/SensitiveGate";
import type { DisguiseCodeStore } from "../domain/codeStore";
import { createLockService } from "../domain/lockService";
import { createSensitiveAccess } from "../domain/sensitiveAccess";
import { LockServiceContext } from "../hooks/LockServiceContext";
import { fakeCodeStore } from "./fixtures";

jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));

const textOf = (n: TestInstance): string => n.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("");

const store = (configured: boolean) => fakeCodeStore({ configured });

async function render(mode: AppMode | null, s: DisguiseCodeStore, access = createSensitiveAccess()) {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () =>
    root.render(
      <AppModeContext.Provider value={{ mode, chooseMode: async () => undefined, resetMode: async () => undefined, lockForNewCode: () => undefined }}>
        <LockServiceContext.Provider value={createLockService(s, access)}>
          <SensitiveGate>
            <Text>Contatos da Ana</Text>
          </SensitiveGate>
        </LockServiceContext.Provider>
      </AppModeContext.Provider>,
    ),
  );
  return { root, text: () => root.container.queryAll((n) => n.type === "Text").map(textOf).join("\n") };
}

describe("SensitiveGate (issue #147)", () => {
  it("no celular da usuária pede o código antes de mostrar", async () => {
    const { root, text } = await render("user", store(true));
    expect(text()).not.toContain("Contatos da Ana");
    // Só a calculadora, sem nenhuma dica na tela (sigilo).
    expect(text()).not.toContain("código");
    expect(text()).toContain("÷");
    act(() => root.unmount());
  });
  it("já confirmado há pouco, ou no estabelecimento, ou sem disfarce: abre direto", async () => {
    const access = createSensitiveAccess();
    access.confirm();
    for (const [mode, s, a] of [["user", store(true), access], ["company", store(true), createSensitiveAccess()], ["user", store(false), createSensitiveAccess()]] as const) {
      const { root, text } = await render(mode, s, a);
      expect(text()).toContain("Contatos da Ana");
      act(() => root.unmount());
    }
  });
  it("logo depois de entrar pela calculadora não pede o código de novo (issue #180)", async () => {
    const access = createSensitiveAccess();
    const s = store(true);
    await createLockService(s, access).unlock("4821");
    const { root, text } = await render("user", s, access);
    expect(text()).toContain("Contatos da Ana");
    act(() => root.unmount());
  });
});

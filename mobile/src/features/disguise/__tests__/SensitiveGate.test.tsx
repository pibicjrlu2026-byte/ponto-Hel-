import { act } from "react";
import { Text } from "react-native";
import { createRoot, type TestInstance } from "test-renderer";
import { AppModeContext } from "@/features/onboarding/hooks/AppModeContext";
import type { AppMode } from "@/features/onboarding/domain/appMode";
import { SensitiveGate } from "../components/SensitiveGate";
import type { DisguiseCodeStore } from "../data/disguiseCodeStore";
import { createSensitiveAccess } from "../domain/sensitiveAccess";

jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));

const textOf = (n: TestInstance): string => n.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("");

const store = (configured: boolean, ok = true): DisguiseCodeStore => ({
  isConfigured: async () => configured,
  save: jest.fn(),
  check: async () => (ok ? { ok: true } : { ok: false, waitMs: 0 }),
  hasDuress: async () => false,
  saveDuress: jest.fn(),
  clearDuress: jest.fn(),
  reset: jest.fn(),
});

async function render(mode: AppMode | null, s: DisguiseCodeStore, access = createSensitiveAccess()) {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () =>
    root.render(
      <AppModeContext.Provider value={{ mode, chooseMode: async () => undefined, resetMode: async () => undefined }}>
        <SensitiveGate store={s} access={access}>
          <Text>Contatos da Ana</Text>
        </SensitiveGate>
      </AppModeContext.Provider>,
    ),
  );
  return { root, text: () => root.container.queryAll((n) => n.type === "Text").map(textOf).join("\n") };
}

describe("SensitiveGate (issue #147)", () => {
  it("no celular da usuária pede o código antes de mostrar", async () => {
    const { root, text } = await render("user", store(true));
    expect(text()).not.toContain("Contatos da Ana");
    expect(text()).toContain("Digite o código");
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
});

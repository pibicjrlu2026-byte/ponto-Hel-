import { act } from "react";
import { Alert, Linking, type AlertButton } from "react-native";
import { createRoot, type TestInstance } from "test-renderer";
import { HowToHelpGuide } from "../components/HowToHelpGuide";
import { HOW_TO_HELP_REVIEW_NOTE, HOW_TO_HELP_STEPS } from "../domain/howToHelp";

function textOf(node: TestInstance): string {
  return node.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("");
}

async function render() {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<HowToHelpGuide />));
  return root;
}

/** Toca no botão e responde ao diálogo de confirmação com o botão de texto `answer`. */
async function pressAndAnswer(root: Awaited<ReturnType<typeof render>>, testID: string, answer: string) {
  const alert = jest.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons?: AlertButton[]) => {
    buttons?.find((b) => b.text === answer)?.onPress?.();
  });
  const [button] = root.container.queryAll((n) => n.props.testID === testID && typeof n.props.onClick === "function");
  await act(async () => button!.props.onClick({ nativeEvent: {} }));
  alert.mockRestore();
}

beforeEach(() => jest.spyOn(Linking, "openURL").mockResolvedValue(undefined));
afterEach(() => jest.restoreAllMocks());

describe("cartão de bolso \"Como atender\" (issue #109)", () => {
  it("tem os 6 passos do manual, cobrindo código, sinal, segurança, 190/180 e sigilo", () => {
    expect(HOW_TO_HELP_STEPS).toHaveLength(6);
    const all = HOW_TO_HELP_STEPS.map((s) => `${s.title} ${s.detail}`).join(" ");
    for (const term of [/vibra/, /código de segurança/, /polegar/, /varie/, /segurança ou das câmeras/, /sozinha/, /190/, /180/, /Não fotografe/]) {
      expect(all).toMatch(term);
    }
  });

  it("mostra os passos numerados e o aviso de revisão", async () => {
    const root = await render();
    const text = root.container.queryAll((n) => n.type === "Text").map(textOf).join("\n");
    for (const step of HOW_TO_HELP_STEPS) expect(text).toContain(step.title);
    expect(text).toContain(HOW_TO_HELP_REVIEW_NOTE);
    const labels = root.container.queryAll((n) => typeof n.props.accessibilityLabel === "string").map((n) => n.props.accessibilityLabel as string);
    expect(labels).toContain(`Passo 1: ${HOW_TO_HELP_STEPS[0]!.title}. ${HOW_TO_HELP_STEPS[0]!.detail}`);
    root.unmount();
  });

  it("liga 190 e 180 só depois de confirmar", async () => {
    // Uma tela nova a cada toque: o botão ignora toques repetidos por alguns instantes.
    for (const [testID, answer, expected] of [
      ["guide-call-180", "Cancelar", null],
      ["guide-call-180", "Ligar", "tel:180"],
      ["guide-call-190", "Ligar", "tel:190"],
    ] as const) {
      (Linking.openURL as jest.Mock).mockClear();
      const root = await render();
      await pressAndAnswer(root, testID, answer);
      if (expected) expect(Linking.openURL).toHaveBeenCalledWith(expected);
      else expect(Linking.openURL).not.toHaveBeenCalled();
      root.unmount();
    }
  });

  it("abre a versão para imprimir no site", async () => {
    const root = await render();
    const [print] = root.container.queryAll((n) => n.props.testID === "guide-print" && typeof n.props.onClick === "function");
    await act(async () => print!.props.onClick({ nativeEvent: {} }));
    expect(Linking.openURL).toHaveBeenCalledWith(expect.stringMatching(/\/como-atender\.html$/));
    root.unmount();
  });
});

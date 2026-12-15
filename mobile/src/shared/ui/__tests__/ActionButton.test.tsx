import { act } from "react";
import { StyleSheet, type TextStyle, type ViewStyle } from "react-native";
import { createRoot, type TestInstance } from "test-renderer";
import { ActionButton } from "../ActionButton";
import { Field } from "../Screen";
import { MIN_TOUCH, radius } from "../theme";

/** Texto visível de um elemento, juntando os filhos. */
function textOf(node: TestInstance): string {
  return node.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("");
}

async function render(element: React.ReactElement) {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(element));
  return root.container;
}

const LONG_LABEL = "Um rótulo bem comprido para conferir que o texto quebra linha em vez de ser cortado no botão";

describe("botões e campos (issue #72)", () => {
  it("botão tem altura mínima, nunca fixa, e o texto não é cortado", async () => {
    const tree = await render(<ActionButton label={LONG_LABEL} onPress={() => undefined} />);
    const [button] = tree.queryAll((n) => n.props.accessibilityRole === "button");
    const style = StyleSheet.flatten(button!.props.style) as ViewStyle;
    expect(style.minHeight).toBeGreaterThanOrEqual(MIN_TOUCH);
    expect(style.height).toBeUndefined();

    const [label] = tree.queryAll((n) => n.type === "Text");
    expect(label!.props.numberOfLines).toBeUndefined();
    expect(label!.props.adjustsFontSizeToFit).toBeUndefined();
    expect(label!.props.allowFontScaling).not.toBe(false);
  });

  it("nome acessível é igual ao texto visível, inclusive ocupado", async () => {
    for (const props of [{ label: "Salvar" }, { label: "Salvar", busy: true, busyLabel: "Salvando…" }]) {
      const tree = await render(<ActionButton {...props} onPress={() => undefined} />);
      const [button] = tree.queryAll((n) => n.props.accessibilityRole === "button");
      expect(button!.props.accessibilityLabel).toBe(textOf(button!));
    }
  });

  it("estado de escolha e de ocupado chega ao leitor de tela", async () => {
    const tree = await render(<ActionButton label="3" accessibilityRole="radio" selected onPress={() => undefined} />);
    const [radio] = tree.queryAll((n) => n.props.accessibilityRole === "radio");
    expect(radio!.props.accessibilityState).toMatchObject({ checked: true, disabled: false });
    const busy = await render(<ActionButton label="Enviar" busy onPress={() => undefined} />);
    const [b] = busy.queryAll((n) => n.props.accessibilityRole === "button");
    expect(b!.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
  });

  it("opções de seleção têm estilo contornado, diferente da confirmação sólida", async () => {
    const tree = await render(
      <>
        <ActionButton label="Usuária" accessibilityRole="radio" selected onPress={() => undefined} />
        <ActionButton label="Estabelecimento" accessibilityRole="radio" onPress={() => undefined} />
        <ActionButton label="Salvar" variant="primary" onPress={() => undefined} />
      </>,
    );
    const [selected, unselected] = tree.queryAll((n) => n.props.accessibilityRole === "radio");
    const [confirm] = tree.queryAll((n) => n.props.accessibilityLabel === "Salvar");
    const selectedStyle = StyleSheet.flatten(selected!.props.style) as ViewStyle;
    const unselectedStyle = StyleSheet.flatten(unselected!.props.style) as ViewStyle;
    const confirmStyle = StyleSheet.flatten(confirm!.props.style) as ViewStyle;

    expect(selectedStyle.borderRadius).toBe(radius.pill);
    expect(selectedStyle.borderWidth).toBe(2);
    expect(selectedStyle.backgroundColor).not.toBe(confirmStyle.backgroundColor);
    expect(unselectedStyle.borderWidth).toBe(1);
    expect(confirmStyle.borderWidth).toBe(0);
    expect(confirmStyle.borderRadius).not.toBe(radius.pill);
  });

  it("campo de texto usa fonte de pelo menos 16 e o rótulo visível como nome", async () => {
    const tree = await render(<Field label="CPF" value="" onChangeText={() => undefined} />);
    const [input] = tree.queryAll((n) => n.type === "TextInput");
    const style = StyleSheet.flatten(input!.props.style) as TextStyle & ViewStyle;
    expect(style.fontSize).toBeGreaterThanOrEqual(16);
    expect(style.minHeight).toBeGreaterThanOrEqual(MIN_TOUCH);
    expect(input!.props.accessibilityLabel).toBe("CPF");
    expect(tree.queryAll((n) => n.type === "Text").map(textOf)).toContain("CPF");
  });
});

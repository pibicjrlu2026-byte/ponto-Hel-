import * as Clipboard from "expo-clipboard";
import { act } from "react";
import { Share } from "react-native";
import { createRoot } from "test-renderer";
import { InviteCodeCard } from "../components/InviteCodeCard";

jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn(async () => true) }));
// Botão simples para o teste chamar o onPress direto.
jest.mock("@/shared/ui/ActionButton", () => ({
  ActionButton: (props: { testID?: string; label: string; onPress: () => void }) => {
    const { createElement } = jest.requireActual<typeof import("react")>("react");
    return createElement("TestButton", props);
  },
}));

const invite = { code: "ABCD2345", expiresAt: new Date(2026, 11, 10, 15, 30) };

async function render() {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<InviteCodeCard invite={invite} hint="Envie só para quem você confia." />));
  return root.container;
}

describe("cartão do código de convite (issue #161)", () => {
  it("copia só o código", async () => {
    const tree = await render();
    const [copy] = tree.queryAll((n) => n.props.testID === "invite-copy" && n.type === "TestButton");
    await act(async () => copy!.props.onPress());
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith("ABCD2345");
    const [copied] = tree.queryAll((n) => n.props.testID === "invite-copy" && n.type === "TestButton");
    expect(copied!.props.label).toBe("Copiado");
  });

  it("compartilha o texto neutro com a validade", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    const tree = await render();
    const [button] = tree.queryAll((n) => n.props.testID === "invite-share" && n.type === "TestButton");
    await act(async () => button!.props.onPress());
    expect(share).toHaveBeenCalledWith({ message: "Código: ABCD2345\nVale até 10/12 às 15:30." });
  });
});

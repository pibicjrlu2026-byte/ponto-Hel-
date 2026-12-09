import { act } from "react";
import { createRoot } from "test-renderer";
import { teamContactText } from "@/shared/config/support";
import { ForgotPasswordForm } from "../components/ForgotPasswordForm";
import { resetRequestedMessage, resetRequestError } from "../domain/passwordReset";

const mockRequestPasswordReset = jest.fn(async (_cpf: string) => undefined);
jest.mock("../hooks/AuthProvider", () => ({ useAuth: () => ({ account: { requestPasswordReset: mockRequestPasswordReset } }) }));
// Sem a trava de toque duplo (timer real), para o teste tocar de novo na hora.
jest.mock("@/shared/hooks/useGuardedAction", () => ({
  useGuardedAction: <A extends unknown[]>(fn: (...args: A) => Promise<unknown>) => ({ trigger: fn, isRunning: false }),
}));
jest.mock("@/shared/ui/ActionButton", () => ({
  ActionButton: (props: { testID?: string; label: string; onPress: () => void }) => {
    const { createElement } = jest.requireActual<typeof import("react")>("react");
    return createElement("TestButton", props);
  },
}));

const texts = (tree: ReturnType<typeof createRoot>["container"]) =>
  tree.queryAll((n) => n.type === "Text").map((n) => n.children.filter((c) => typeof c === "string").join(""));

async function render(initialDocument = "") {
  const root = createRoot({ textComponentTypes: ["Text"] });
  const onBack = jest.fn();
  await act(async () => root.render(<ForgotPasswordForm initialDocument={initialDocument} onBack={onBack} />));
  return { tree: root.container, onBack };
}
const press = async (tree: ReturnType<typeof createRoot>["container"], testID: string) => {
  const [button] = tree.queryAll((n) => n.type === "TestButton" && n.props.testID === testID);
  await act(async () => button!.props.onPress());
};

beforeEach(() => mockRequestPasswordReset.mockClear());

describe("Esqueceu a senha? (issue #154)", () => {
  it("mensagem igual para qualquer CPF, sem dizer se existe conta ou e-mail, com o contato da equipe", () => {
    expect(resetRequestedMessage()).toContain("Se houver e-mail de recuperação");
    expect(resetRequestedMessage()).toContain("fale com a equipe do projeto");
    expect(resetRequestedMessage("(82) 90000-0000")).toContain("fale com a equipe: (82) 90000-0000");
    expect(teamContactText(null)).toBe("fale com a equipe do projeto");
  });

  it("traduz os erros do pedido", () => {
    expect(resetRequestError({ status: 0 })).toMatch(/Sem conexão/);
    expect(resetRequestError({ status: 429 })).toMatch(/Muitos pedidos/);
    expect(resetRequestError(new Error("x"))).toMatch(/equipe/);
  });

  it("envia o CPF já digitado na tela de entrar e mostra a mensagem neutra", async () => {
    const { tree, onBack } = await render("529.982.247-25");
    await press(tree, "enviar-link");
    expect(mockRequestPasswordReset).toHaveBeenCalledWith("529.982.247-25");
    expect(texts(tree)).toContain(resetRequestedMessage());
    await press(tree, "voltar-entrar");
    expect(onBack).toHaveBeenCalled();
  });

  it("aceita CNPJ de estabelecimento (issue #181)", async () => {
    const { tree } = await render();
    const [field] = tree.queryAll((n) => n.props.testID === "documento-recuperar" && typeof n.props.onChangeText === "function");
    await act(async () => field!.props.onChangeText("11222333000181"));
    await press(tree, "enviar-link");
    expect(mockRequestPasswordReset).toHaveBeenCalledWith("11.222.333/0001-81");
  });

  it("não envia documento inválido", async () => {
    const { tree } = await render();
    const [field] = tree.queryAll((n) => n.props.testID === "documento-recuperar" && typeof n.props.onChangeText === "function");
    await act(async () => field!.props.onChangeText("12345"));
    await press(tree, "enviar-link");
    expect(mockRequestPasswordReset).not.toHaveBeenCalled();
    expect(texts(tree)).toContain("Confira o CPF ou CNPJ.");
  });

  it("falha de rede mostra erro e deixa tentar de novo", async () => {
    mockRequestPasswordReset.mockRejectedValueOnce(Object.assign(new Error("x"), { status: 0 }));
    const { tree } = await render("529.982.247-25");
    await press(tree, "enviar-link");
    expect(texts(tree).some((t) => t.includes("Sem conexão"))).toBe(true);
    expect(tree.queryAll((n) => n.type === "TestButton" && n.props.testID === "enviar-link")).toHaveLength(1);
  });
});

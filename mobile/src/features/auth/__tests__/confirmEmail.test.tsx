import { act } from "react";
import { createRoot } from "test-renderer";
import { ConfirmEmailScreen } from "../components/ConfirmEmailScreen";
import { signupEmailMemory } from "../data/apiEmailVerifier";
import type { EmailVerifier } from "../domain/emailVerification";

const mockReload = jest.fn(async () => undefined);
const roots: ReturnType<typeof createRoot>[] = [];
jest.mock("../hooks/AuthProvider", () => ({ useAuth: () => ({ reload: mockReload }) }));
jest.mock("@/shared/api/client", () => ({ apiRequest: jest.fn() }));
jest.mock("@/shared/hooks/useGuardedAction", () => ({
  useGuardedAction: <A extends unknown[]>(fn: (...args: A) => Promise<unknown>) => ({ trigger: fn, isRunning: false }),
}));
jest.mock("@/shared/ui/ActionButton", () => ({
  ActionButton: (props: { testID?: string; label: string; onPress: () => void }) => {
    const { createElement } = jest.requireActual<typeof import("react")>("react");
    return createElement("TestButton", props);
  },
}));

type Tree = ReturnType<typeof createRoot>["container"];
const texts = (tree: Tree) => tree.queryAll((n) => n.type === "Text").map((n) => n.children.filter((c) => typeof c === "string").join(""));
const button = (tree: Tree, testID: string) => tree.queryAll((n) => n.type === "TestButton" && n.props.testID === testID)[0];
const press = async (tree: Tree, testID: string) => act(async () => button(tree, testID)!.props.onPress());
const type = async (tree: Tree, testID: string, value: string) => {
  const [field] = tree.queryAll((n) => n.props.testID === testID && typeof n.props.onChangeText === "function");
  await act(async () => field!.props.onChangeText(value));
};

function fakeVerifier(over: Partial<EmailVerifier> = {}): EmailVerifier {
  return {
    status: jest.fn(async () => ({ verified: false, email: null, resendInS: 0 })),
    send: jest.fn(async () => ({ email: "c***@p***.com.br", expiresInS: 900, resendInS: 60 })),
    confirm: jest.fn(async () => undefined),
    ...over,
  };
}

async function render(verifier: EmailVerifier) {
  const root = createRoot({ textComponentTypes: ["Text"] });
  roots.push(root);
  await act(async () => root.render(<ConfirmEmailScreen verifier={verifier} />));
  return root.container;
}

afterEach(async () => {
  await act(async () => {
    for (const root of roots.splice(0)) root.unmount();
  });
});

beforeEach(() => {
  mockReload.mockClear();
  signupEmailMemory.set(null);
});

describe("tela Confirme seu e-mail (issue #181)", () => {
  it("sem código enviado, pede o e-mail (já preenchido com o do cadastro), envia e confirma", async () => {
    signupEmailMemory.set("contato@padaria.com.br");
    const verifier = fakeVerifier();
    const tree = await render(verifier);
    await press(tree, "enviar-codigo");
    expect(verifier.send).toHaveBeenCalledWith("contato@padaria.com.br");
    expect(texts(tree).some((t) => t.includes("c***@p***.com.br"))).toBe(true);
    expect(button(tree, "reenviar-codigo")!.props.label).toMatch(/Reenviar em 60 s/);
    await type(tree, "codigo", "123456");
    await press(tree, "confirmar-codigo");
    expect(verifier.confirm).toHaveBeenCalledWith("123456");
    expect(mockReload).toHaveBeenCalled();
  });

  it("sem SMTP configurado mostra a mensagem e não trava", async () => {
    const verifier = fakeVerifier({ send: jest.fn(async () => Promise.reject(Object.assign(new Error("x"), { status: 503 }))) });
    const tree = await render(verifier);
    await type(tree, "confirmar-email", "contato@padaria.com.br");
    await press(tree, "enviar-codigo");
    expect(texts(tree)).toContain("Não deu para enviar o código agora. Tente mais tarde.");
    expect(button(tree, "enviar-codigo")).toBeDefined();
  });

  it("código já enviado: mostra para onde, aceita trocar o e-mail e avisa código errado", async () => {
    const verifier = fakeVerifier({
      status: jest.fn(async () => ({ verified: false, email: "c***@p***.com.br", resendInS: 0 })),
      confirm: jest.fn(async () => Promise.reject(Object.assign(new Error("x"), { status: 422 }))),
    });
    const tree = await render(verifier);
    await type(tree, "codigo", "999999");
    await press(tree, "confirmar-codigo");
    expect(texts(tree).some((t) => t.includes("Código incorreto"))).toBe(true);
    expect(mockReload).not.toHaveBeenCalled();
    await press(tree, "trocar-email");
    expect(button(tree, "enviar-codigo")).toBeDefined();
  });

  it("conta já confirmada recarrega o perfil", async () => {
    await render(fakeVerifier({ status: jest.fn(async () => ({ verified: true, email: "c***@p***.com.br", resendInS: 0 })) }));
    expect(mockReload).toHaveBeenCalled();
  });

  it("envio de e-mail fora do ar: mostra o erro e deixa entrar depois, sem ficar preso", async () => {
    const verifier = fakeVerifier({ send: jest.fn(async () => Promise.reject(new Error("503"))) });
    const onLater = jest.fn();
    const root = createRoot({ textComponentTypes: ["Text"] });
    roots.push(root);
    await act(async () => root.render(<ConfirmEmailScreen verifier={verifier} onLater={onLater} onSignOut={jest.fn()} fullScreen />));
    const tree = root.container;
    await type(tree, "confirmar-email", "contato@padaria.com.br");
    await press(tree, "enviar-codigo");
    expect(texts(tree).some((t) => /Não deu|Tente/.test(t))).toBe(true);
    await press(tree, "email-depois");
    expect(onLater).toHaveBeenCalled();
  });

  it("na tela do cadastro do ponto não há como pular a confirmação", async () => {
    const tree = await render(fakeVerifier());
    expect(button(tree, "email-depois")).toBeUndefined();
  });
});

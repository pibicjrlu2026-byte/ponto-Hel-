import { act } from "react";
import { createRoot } from "test-renderer";
import { RecoveryEmailSection } from "../components/RecoveryEmailSection";
import type { EmailVerifier } from "@/features/auth/domain/emailVerification";
import { companySendError, recoveryActionError, recoveryFormProblem, recoveryStatusText } from "../domain/recoveryEmail";

const mockRecoveryEmail = jest.fn(async (): Promise<string | null> => null);
const mockConfirmPassword = jest.fn(async (_password: string): Promise<void> => undefined);
let mockRole: "user" | "company" = "user";
const mockSetRecoveryEmail = jest.fn(async (_password: string, email: string | null): Promise<string | null> => (email ? "n***@o***.com" : null));
jest.mock("@/shared/api/client", () => ({ apiRequest: jest.fn() }));
// Mesmo objeto a cada render, como o repositório real.
jest.mock("@/features/auth/hooks/AuthProvider", () => {
  const account = {
    recoveryEmail: () => mockRecoveryEmail(),
    setRecoveryEmail: (password: string, email: string | null) => mockSetRecoveryEmail(password, email),
    confirmPassword: (password: string) => mockConfirmPassword(password),
  };
  return { useAuth: () => ({ account, profile: { name: "X", role: mockRole } }) };
});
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

type Tree = ReturnType<typeof createRoot>["container"];
const texts = (tree: Tree) => tree.queryAll((n) => n.type === "Text").map((n) => n.children.filter((c) => typeof c === "string").join(""));
const button = (tree: Tree, testID: string) => tree.queryAll((n) => n.type === "TestButton" && n.props.testID === testID)[0];
const press = async (tree: Tree, testID: string) => act(async () => button(tree, testID)!.props.onPress());
const type = async (tree: Tree, testID: string, value: string) => {
  const [field] = tree.queryAll((n) => n.props.testID === testID && typeof n.props.onChangeText === "function");
  await act(async () => field!.props.onChangeText(value));
};

async function render(verifier?: EmailVerifier) {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<RecoveryEmailSection verifier={verifier} />));
  return root.container;
}

beforeEach(() => {
  mockRole = "user";
  mockRecoveryEmail.mockClear();
  mockSetRecoveryEmail.mockClear();
  mockConfirmPassword.mockClear();
});

describe("regras do e-mail de recuperação (issue #154)", () => {
  it("mostra só o e-mail mascarado vindo do servidor", () => {
    expect(recoveryStatusText("m***@g***.com")).toBe("E-mail de recuperação: m***@g***.com");
    expect(recoveryStatusText(null)).toMatch(/Nenhum/);
  });
  it("confere e-mail e senha antes de enviar", () => {
    expect(recoveryFormProblem("set", "maria", "x")).toBe("Confira o e-mail.");
    expect(recoveryFormProblem("set", "maria@gmail.com", "")).toBe("Digite sua senha atual.");
    expect(recoveryFormProblem("set", " maria@gmail.com ", "abc12345")).toBeNull();
    expect(recoveryFormProblem("remove", "", "abc12345")).toBeNull();
  });
  it("traduz erros", () => {
    expect(recoveryActionError({ code: "auth/invalid-credential" })).toBe("Senha incorreta.");
    expect(recoveryActionError({ status: 401 })).toMatch(/senha de novo/);
    expect(recoveryActionError({ status: 0 })).toMatch(/Sem conexão/);
  });
});

describe("seção em Minha conta", () => {
  it("cadastra pedindo a senha atual e passa a mostrar o e-mail mascarado", async () => {
    const tree = await render();
    expect(texts(tree)).toContain("Nenhum e-mail de recuperação cadastrado.");
    expect(button(tree, "recovery-remove")).toBeUndefined();
    await press(tree, "recovery-open");
    await type(tree, "recovery-email", " nova@outlook.com ");
    await type(tree, "recovery-password", "abc12345");
    await press(tree, "recovery-save");
    expect(mockSetRecoveryEmail).toHaveBeenCalledWith("abc12345", "nova@outlook.com");
    expect(texts(tree)).toContain("E-mail de recuperação: n***@o***.com");
    expect(texts(tree).join(" ")).not.toContain("nova@outlook.com");
    expect(button(tree, "recovery-remove")).toBeDefined();
  });

  it("remove com a senha; senha errada mostra erro e limpa o campo", async () => {
    mockRecoveryEmail.mockResolvedValueOnce("m***@g***.com");
    const tree = await render();
    expect(texts(tree)).toContain("E-mail de recuperação: m***@g***.com");
    await press(tree, "recovery-remove");
    mockSetRecoveryEmail.mockRejectedValueOnce({ code: "auth/wrong-password" });
    await type(tree, "recovery-password", "errada1");
    await press(tree, "recovery-save");
    expect(texts(tree)).toContain("Senha incorreta.");
    await type(tree, "recovery-password", "abc12345");
    await press(tree, "recovery-save");
    expect(mockSetRecoveryEmail).toHaveBeenLastCalledWith("abc12345", null);
    expect(texts(tree)).toContain("Nenhum e-mail de recuperação cadastrado.");
  });
});

describe("estabelecimento troca o e-mail só com o código (issue #181)", () => {
  const verifier = () => ({
    status: jest.fn(),
    send: jest.fn(async () => ({ email: "n***@p***.com.br", expiresInS: 900, resendInS: 60 })),
    confirm: jest.fn(async () => undefined),
  });

  it("sem remover; pede a senha, manda o código para o e-mail novo e só salva depois do código certo", async () => {
    mockRole = "company";
    mockRecoveryEmail.mockResolvedValueOnce("c***@p***.com.br").mockResolvedValueOnce("n***@p***.com.br");
    const v = verifier();
    const tree = await render(v);
    expect(texts(tree)).toContain("E-mail de recuperação: c***@p***.com.br");
    expect(button(tree, "recovery-remove")).toBeUndefined();
    await press(tree, "recovery-open");
    await type(tree, "recovery-email", " novo@padaria.com.br ");
    await type(tree, "recovery-password", "abc12345");
    expect(button(tree, "recovery-save")!.props.label).toBe("Enviar código");
    await press(tree, "recovery-save");
    expect(mockConfirmPassword).toHaveBeenCalledWith("abc12345");
    expect(v.send).toHaveBeenCalledWith("novo@padaria.com.br");
    expect(mockSetRecoveryEmail).not.toHaveBeenCalled();
    expect(texts(tree).join(" ")).toContain("Enviamos um código para n***@p***.com.br");
    expect(texts(tree)).toContain("E-mail de recuperação: c***@p***.com.br");

    await type(tree, "recovery-code", "123");
    await press(tree, "recovery-confirm");
    expect(texts(tree)).toContain("Digite os 6 números do código.");
    expect(v.confirm).not.toHaveBeenCalled();
    v.confirm.mockRejectedValueOnce({ status: 422 });
    await type(tree, "recovery-code", "000 000");
    await press(tree, "recovery-confirm");
    expect(texts(tree).join(" ")).toMatch(/Código incorreto/);
    await type(tree, "recovery-code", "123 456");
    await press(tree, "recovery-confirm");
    expect(v.confirm).toHaveBeenLastCalledWith("123 456");
    expect(texts(tree)).toContain("E-mail confirmado e salvo.");
    expect(texts(tree)).toContain("E-mail de recuperação: n***@p***.com.br");
  });

  it("senha errada não envia código", async () => {
    mockRole = "company";
    mockConfirmPassword.mockRejectedValueOnce({ code: "auth/wrong-password" });
    const v = verifier();
    const tree = await render(v);
    await press(tree, "recovery-open");
    await type(tree, "recovery-email", "novo@padaria.com.br");
    await type(tree, "recovery-password", "errada1");
    await press(tree, "recovery-save");
    expect(v.send).not.toHaveBeenCalled();
    expect(texts(tree)).toContain("Senha incorreta.");
  });

  it("traduz erros da senha e do envio", () => {
    expect(companySendError({ code: "auth/invalid-credential" })).toBe("Senha incorreta.");
    expect(companySendError({ status: 429 })).toMatch(/Aguarde/);
    expect(companySendError({ status: 503 })).toMatch(/Não deu para enviar o código/);
  });
});

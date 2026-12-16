import { act } from "react";
import { createRoot } from "test-renderer";
import { SignInForm } from "../components/SignInForm";
import { SignUpForm } from "../components/SignUpForm";
import { apiEmailVerifier, signupEmailMemory } from "../data/apiEmailVerifier";

const mockSignUp = jest.fn(async (_input: unknown) => undefined);
const mockSignIn = jest.fn(async (_doc: unknown, _password: string) => undefined);
const mockReload = jest.fn(async () => undefined);
const mockPush = jest.fn();
jest.mock("@/shared/api/client", () => ({ apiRequest: jest.fn(), ApiError: class extends Error {} }));
jest.mock("../hooks/AuthProvider", () => ({ useAuth: () => ({ account: { signUp: mockSignUp, signIn: mockSignIn, currentUser: () => ({ uid: "u1" }) }, reload: mockReload }) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true, replace: jest.fn() }) }));
jest.mock("@/shared/hooks/useGuardedAction", () => ({
  useGuardedAction: <A extends unknown[]>(fn: (...args: A) => Promise<unknown>) => ({ trigger: fn, isRunning: false }),
}));
jest.mock("@/shared/ui/ActionButton", () => ({
  ActionButton: (props: { testID?: string; label: string; onPress: () => void }) => {
    const { createElement } = jest.requireActual<typeof import("react")>("react");
    return createElement("TestButton", props);
  },
}));
jest.mock("@/shared/ui/Checkbox", () => ({
  Checkbox: (props: { testID?: string; checked: boolean; onChange: (v: boolean) => void }) => {
    const { createElement } = jest.requireActual<typeof import("react")>("react");
    return createElement("TestCheckbox", props);
  },
}));
jest.mock("@/shared/ui/OptionGroup", () => ({
  OptionGroup: (props: { value: string; onChange: (v: string) => void }) => {
    const { createElement } = jest.requireActual<typeof import("react")>("react");
    return createElement("TestOptions", props);
  },
}));

type Tree = ReturnType<typeof createRoot>["container"];
const fieldIds = (tree: Tree) => tree.queryAll((n) => typeof n.props.testID === "string" && typeof n.props.onChangeText === "function").map((n) => n.props.testID as string);
const labels = (tree: Tree) => tree.queryAll((n) => n.type === "TestButton").map((n) => n.props.label as string);
const type = async (tree: Tree, testID: string, value: string) => {
  const [field] = tree.queryAll((n) => n.props.testID === testID && typeof n.props.onChangeText === "function");
  await act(async () => field!.props.onChangeText(value));
};
const choose = async (tree: Tree, role: string) => {
  const [card] = tree.queryAll((n) => n.props.testID === `cadastro-tipo-${role}` && typeof n.props.onClick === "function");
  await act(async () => card!.props.onClick({ nativeEvent: {}, stopPropagation: () => undefined }));
};
const answerCode = async (tree: Tree, value: "sim" | "nao") => {
  await act(async () => tree.queryAll((n) => n.type === "TestOptions")[0]!.props.onChange(value));
};
const press = async (tree: Tree, label: string) => {
  const [b] = tree.queryAll((n) => n.type === "TestButton" && n.props.label === label);
  await act(async () => b!.props.onPress());
};
async function render(el: React.ReactElement) {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(el));
  return root.container;
}

beforeEach(() => {
  jest.clearAllMocks();
  signupEmailMemory.set(null);
});

describe("Entrar mínimo (issue #183)", () => {
  it("só documento, senha, Entrar, Esqueceu a senha? e Criar conta; sem escolha de perfil", async () => {
    const tree = await render(<SignInForm />);
    expect([...new Set(fieldIds(tree))]).toEqual(["documento", "senha"]);
    expect(labels(tree)).toEqual(["Entrar", "Esqueceu a senha?", "Criar conta"]);
    expect(tree.queryAll((n) => n.type === "TestOptions")).toHaveLength(0);
    const variants = tree.queryAll((n) => n.type === "TestButton").map((n) => n.props.variant as string);
    expect(variants).toEqual(["primary", "link", "link"]);
    await press(tree, "Criar conta");
    expect(mockPush).toHaveBeenCalledWith("/criar-conta");
  });
  it("não aceita login alfabético", async () => {
    const tree = await render(<SignInForm />);
    await type(tree, "documento", "admin11111111111");
    await type(tree, "senha", "senhaboa123");
    await press(tree, "Entrar");
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(tree.queryAll((n) => n.type === "Text" && String(n.props.children).includes("CPF ou CNPJ inválido"))).toHaveLength(1);
  });
  it("entra com CNPJ e aceita o CPF administrativo excepcional", async () => {
    const tree = await render(<SignInForm />);
    await type(tree, "documento", "11222333000181");
    await type(tree, "senha", "senhaboa123");
    await press(tree, "Entrar");
    expect((mockSignIn.mock.calls[0]![0] as { kind: string }).kind).toBe("cnpj");

    mockSignIn.mockClear();
    const adminTree = await render(<SignInForm />);
    await type(adminTree, "documento", "11111111111");
    await type(adminTree, "senha", "senhaboa123");
    await press(adminTree, "Entrar");
    expect((mockSignIn.mock.calls[0]![0] as { digits: string }).digits).toBe("11111111111");
  });
});

describe("Criar conta (issues #181 e #183)", () => {
  it("celular do estabelecimento: cadastro simples pede e-mail e recebe o código", async () => {
    const send = jest.spyOn(apiEmailVerifier, "send").mockResolvedValue({ email: "c***@p***.com.br", expiresInS: 900, resendInS: 60 });
    const tree = await render(<SignUpForm />);
    expect(fieldIds(tree)).toEqual([]);
    await choose(tree, "company");
    expect(tree.queryAll((n) => n.type === "TestOptions")).toHaveLength(0);
    expect([...new Set(fieldIds(tree))]).toEqual(["cadastro-name", "cadastro-document", "cadastro-address", "cadastro-email", "cadastro-password"]);
    await type(tree, "cadastro-name", "Padaria");
    await type(tree, "cadastro-document", "11222333000181");
    await type(tree, "cadastro-address", " Rua A, 10, Centro ");
    await type(tree, "cadastro-email", " Contato@Padaria.com.br ");
    await type(tree, "cadastro-password", "senhaboa123");
    await act(async () => tree.queryAll((n) => n.type === "TestCheckbox")[0]!.props.onChange(true));
    await press(tree, "Criar conta");
    const input = mockSignUp.mock.calls[0]![0] as { role: string; address?: string; document: { kind: string; digits: string } };
    expect(input.address).toBe("Rua A, 10, Centro");
    expect([input.role, input.document.kind, input.document.digits]).toEqual(["company", "cnpj", "11222333000181"]);
    expect(send).toHaveBeenCalledWith("contato@padaria.com.br");
    expect(signupEmailMemory.get()).toBe("contato@padaria.com.br");
    expect(mockReload).toHaveBeenCalled();
  });
  it("celular da usuária: um campo identifica automaticamente código de pesquisadora ou convite admin", async () => {
    const send = jest.spyOn(apiEmailVerifier, "send");
    const tree = await render(<SignUpForm />);
    await choose(tree, "user");
    expect([...new Set(fieldIds(tree))]).not.toContain("cadastro-accessCode");
    await answerCode(tree, "sim");
    expect([...new Set(fieldIds(tree))]).toEqual(["cadastro-name", "cadastro-document", "cadastro-accessCode", "cadastro-password"]);
    await type(tree, "cadastro-name", "Ana");
    await type(tree, "cadastro-document", "52998224725");
    await type(tree, "cadastro-accessCode", "PH222222");
    await type(tree, "cadastro-password", "senhaboa123");
    await act(async () => tree.queryAll((n) => n.type === "TestCheckbox")[0]!.props.onChange(true));
    await press(tree, "Criar conta");
    expect(mockSignUp.mock.calls[0]![0]).toEqual(expect.objectContaining({ role: "user", accessCode: "PH222222" }));
    expect(mockSignUp.mock.calls[0]![0]).not.toHaveProperty("adminInviteCode");
    expect(send).not.toHaveBeenCalled();
  });
  it("cria nova conta admin com convite vinculado ao CPF, sem compartilhar senha", async () => {
    const tree = await render(<SignUpForm />);
    await choose(tree, "user");
    await answerCode(tree, "sim");
    await type(tree, "cadastro-name", "Bia");
    await type(tree, "cadastro-document", "52998224725");
    await type(tree, "cadastro-accessCode", "AD222222");
    await type(tree, "cadastro-password", "senhaboa123");
    await act(async () => tree.queryAll((n) => n.type === "TestCheckbox")[0]!.props.onChange(true));
    await press(tree, "Criar conta");
    expect(mockSignUp.mock.calls[0]![0]).toEqual(expect.objectContaining({
      role: "user",
      accessCode: "AD222222",
      document: expect.objectContaining({ kind: "cpf", digits: "52998224725" }),
    }));
    expect(mockSignUp.mock.calls[0]![0]).not.toHaveProperty("researcherCode");
    expect(mockSignUp.mock.calls[0]![0]).not.toHaveProperty("adminInviteCode");
  });
  it("usuária sem código cria a conta sem informar nenhum; trocar o tipo volta à escolha", async () => {
    const tree = await render(<SignUpForm />);
    await choose(tree, "company");
    expect(fieldIds(tree)).toContain("cadastro-email");
    const [change] = tree.queryAll((n) => n.props.testID === "cadastro-trocar-tipo" && typeof n.props.onClick === "function");
    await act(async () => change!.props.onClick({ nativeEvent: {}, stopPropagation: () => undefined }));
    expect(fieldIds(tree)).toEqual([]);
    await choose(tree, "user");
    await type(tree, "cadastro-name", "Ana");
    await type(tree, "cadastro-document", "52998224725");
    await type(tree, "cadastro-password", "senhaboa123");
    await act(async () => tree.queryAll((n) => n.type === "TestCheckbox")[0]!.props.onChange(true));
    await press(tree, "Criar conta");
    expect(mockSignUp).not.toHaveBeenCalled();
    await answerCode(tree, "nao");
    await press(tree, "Criar conta");
    expect(mockSignUp.mock.calls[0]![0]).not.toHaveProperty("accessCode");
  });
});

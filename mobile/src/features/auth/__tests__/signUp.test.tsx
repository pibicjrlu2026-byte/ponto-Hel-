import { act } from "react";
import { createRoot } from "test-renderer";
import { SignInForm } from "../components/SignInForm";
import { SignUpForm } from "../components/SignUpForm";
import { apiEmailVerifier, signupEmailMemory } from "../data/apiEmailVerifier";

const mockSignUp = jest.fn(async (_input: unknown) => undefined);
const mockSignIn = jest.fn(async (_doc: unknown, _password: string) => undefined);
const mockReload = jest.fn(async () => undefined);
const mockPush = jest.fn();
let mockMode: "user" | "company" | null = "company";
const mockChooseMode = jest.fn(async (_m: string) => undefined);
const mockApi = jest.fn(async (_path: string, _opts?: unknown): Promise<unknown> => ({}));
jest.mock("../hooks/AuthProvider", () => ({ useAuth: () => ({ account: { signUp: mockSignUp, signIn: mockSignIn, currentUser: () => ({ uid: "u1" }) }, reload: mockReload }) }));
jest.mock("@/features/onboarding/hooks/AppModeContext", () => ({ useAppMode: () => ({ mode: mockMode, chooseMode: mockChooseMode }) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true, replace: jest.fn() }) }));
jest.mock("@/shared/api/client", () => ({ apiRequest: (path: string, opts?: unknown) => mockApi(path, opts), ApiError: class extends Error {} }));
jest.mock("@/features/fieldwork/data/roleCache", () => ({ roleCache: { write: async () => undefined, read: async () => null } }));
jest.mock("@/shared/ui/ConfirmModal", () => ({
  ConfirmModal: (props: { visible: boolean; onConfirm: () => void }) => {
    const { createElement } = jest.requireActual<typeof import("react")>("react");
    return createElement("TestModal", props);
  },
}));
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
const choose = async (tree: Tree, value: "user" | "company") => {
  const [g] = tree.queryAll((n) => n.type === "TestOptions");
  await act(async () => g!.props.onChange(value));
};
const options = (tree: Tree) => (tree.queryAll((n) => n.type === "TestOptions")[0]!.props.options as { value: string }[]).map((o) => o.value);
async function fillPersonal(tree: Tree) {
  await type(tree, "cadastro-name", "Bia");
  await type(tree, "cadastro-document", "52998224725");
  await type(tree, "cadastro-password", "senhaboa123");
  await act(async () => tree.queryAll((n) => n.type === "TestCheckbox")[0]!.props.onChange(true));
}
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
  mockMode = "company";
  signupEmailMemory.set(null);
});

describe("Entrar mínimo (issue #183)", () => {
  it("só documento, senha, Entrar, Esqueceu a senha? e Criar conta", async () => {
    const tree = await render(<SignInForm />);
    expect([...new Set(fieldIds(tree))]).toEqual(["documento", "senha"]);
    expect(labels(tree)).toEqual(["Entrar", "Esqueceu a senha?", "Criar conta"]);
    const variants = tree.queryAll((n) => n.type === "TestButton").map((n) => n.props.variant as string);
    expect(variants).toEqual(["primary", "link", "link"]);
    await press(tree, "Criar conta");
    expect(mockPush).toHaveBeenCalledWith("/criar-conta");
  });
  it("sempre pergunta antes quem vai entrar: usuária, estabelecimento ou equipe", async () => {
    const tree = await render(<SignInForm />);
    const [g] = tree.queryAll((n) => n.type === "TestOptions");
    expect(g!.props.value).toBeNull();
    expect(g!.props.options.map((o: { value: string }) => o.value)).toEqual(["user", "company", "team"]);
    await type(tree, "documento", "11222333000181");
    await type(tree, "senha", "senhaboa123");
    await press(tree, "Entrar");
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(tree.queryAll((n) => n.type === "Text" && n.props.children === "Escolha antes quem vai entrar.").length).toBe(1);
  });
  it("entra com CNPJ", async () => {
    const tree = await render(<SignInForm />);
    await choose(tree, "company");
    await type(tree, "documento", "11222333000181");
    await type(tree, "senha", "senhaboa123");
    await press(tree, "Entrar");
    expect((mockSignIn.mock.calls[0]![0] as { kind: string }).kind).toBe("cnpj");
  });
});

describe("Criar conta (issues #181 e #183)", () => {
  it("celular do estabelecimento: estabelecimento ou pesquisadora; estabelecimento pede e-mail e recebe o código", async () => {
    const send = jest.spyOn(apiEmailVerifier, "send").mockResolvedValue({ email: "c***@p***.com.br", expiresInS: 900, resendInS: 60 });
    const tree = await render(<SignUpForm />);
    expect(options(tree)).toEqual(["company", "team"]);
    expect([...new Set(fieldIds(tree))]).toEqual(["cadastro-name", "cadastro-document", "cadastro-email", "cadastro-password"]);
    await type(tree, "cadastro-name", "Padaria");
    await type(tree, "cadastro-document", "11222333000181");
    await type(tree, "cadastro-email", " Contato@Padaria.com.br ");
    await type(tree, "cadastro-password", "senhaboa123");
    await act(async () => tree.queryAll((n) => n.type === "TestCheckbox")[0]!.props.onChange(true));
    await press(tree, "Criar conta");
    const input = mockSignUp.mock.calls[0]![0] as { role: string; document: { kind: string; digits: string } };
    expect([input.role, input.document.kind, input.document.digits]).toEqual(["company", "cnpj", "11222333000181"]);
    expect(send).toHaveBeenCalledWith("contato@padaria.com.br");
    expect(signupEmailMemory.get()).toBe("contato@padaria.com.br");
    expect(mockReload).toHaveBeenCalled();
  });
  it("celular da usuária: sem e-mail e sem código", async () => {
    mockMode = "user";
    const send = jest.spyOn(apiEmailVerifier, "send");
    const tree = await render(<SignUpForm />);
    expect(options(tree)).toEqual(["user", "team"]);
    expect([...new Set(fieldIds(tree))]).toEqual(["cadastro-name", "cadastro-document", "cadastro-password"]);
    await type(tree, "cadastro-name", "Ana");
    await type(tree, "cadastro-document", "52998224725");
    await type(tree, "cadastro-password", "senhaboa123");
    await act(async () => tree.queryAll((n) => n.type === "TestCheckbox")[0]!.props.onChange(true));
    await press(tree, "Criar conta");
    expect((mockSignUp.mock.calls[0]![0] as { role: string }).role).toBe("user");
    expect(send).not.toHaveBeenCalled();
  });
  it("Sou pesquisadora: código errado não cria a conta e oferece conta de usuária (com disfarce)", async () => {
    mockMode = "company";
    const tree = await render(<SignUpForm />);
    await act(async () => tree.queryAll((n) => n.type === "TestOptions")[0]!.props.onChange("team"));
    expect([...new Set(fieldIds(tree))]).toContain("cadastro-codigo-equipe");
    await fillPersonal(tree);
    mockApi.mockResolvedValueOnce({ valid: false });
    await type(tree, "cadastro-codigo-equipe", "TESTE-ERRADO-1");
    await press(tree, "Criar conta");
    expect(mockSignUp).not.toHaveBeenCalled();
    const modal = tree.queryAll((n) => n.type === "TestModal")[0]!;
    expect(modal.props.visible).toBe(true);
    await act(async () => modal.props.onConfirm());
    expect(mockChooseMode).toHaveBeenCalledWith("user");
  });
  it("Sou pesquisadora: código vazio também recusa sem consultar", async () => {
    mockMode = "user";
    const tree = await render(<SignUpForm />);
    await act(async () => tree.queryAll((n) => n.type === "TestOptions")[0]!.props.onChange("team"));
    await fillPersonal(tree);
    await press(tree, "Criar conta");
    expect(mockApi).not.toHaveBeenCalled();
    expect(tree.queryAll((n) => n.type === "TestModal")[0]!.props.visible).toBe(true);
  });
  it("Sou pesquisadora: código certo cria a conta pessoal e já vira equipe", async () => {
    mockMode = "company";
    const tree = await render(<SignUpForm />);
    await act(async () => tree.queryAll((n) => n.type === "TestOptions")[0]!.props.onChange("team"));
    await fillPersonal(tree);
    await type(tree, "cadastro-codigo-equipe", "TESTE-1234-ABCD");
    mockApi.mockResolvedValueOnce({ valid: true }).mockResolvedValueOnce({ granted: true, already: false });
    await press(tree, "Criar conta");
    expect((mockSignUp.mock.calls[0]![0] as { role: string }).role).toBe("user");
    expect(mockApi.mock.calls.map((c) => c[0])).toEqual(["/api/me?action=researcher-code-check", "/api/me?action=researcher-code"]);
    expect(mockReload).toHaveBeenCalled();
  });
  it("só pergunta o tipo se o celular ainda não tem modo", async () => {
    mockMode = null;
    const tree = await render(<SignUpForm />);
    const [options] = tree.queryAll((n) => n.type === "TestOptions");
    expect(options!.props.value).toBe("user");
    await act(async () => options!.props.onChange("company"));
    expect([...new Set(fieldIds(tree))]).toContain("cadastro-email");
  });
});

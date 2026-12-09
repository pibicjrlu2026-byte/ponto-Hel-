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
jest.mock("../hooks/AuthProvider", () => ({ useAuth: () => ({ account: { signUp: mockSignUp, signIn: mockSignIn }, reload: mockReload }) }));
jest.mock("@/features/onboarding/hooks/AppModeContext", () => ({ useAppMode: () => ({ mode: mockMode }) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true, replace: jest.fn() }) }));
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
  it("só documento, senha, Entrar, Esqueceu a senha e Criar conta", async () => {
    const tree = await render(<SignInForm />);
    expect([...new Set(fieldIds(tree))]).toEqual(["documento", "senha"]);
    expect(labels(tree)).toEqual(["Entrar", "Esqueceu a senha", "Criar conta"]);
    await press(tree, "Criar conta");
    expect(mockPush).toHaveBeenCalledWith("/criar-conta");
  });
  it("entra com CNPJ", async () => {
    const tree = await render(<SignInForm />);
    await type(tree, "documento", "11222333000181");
    await type(tree, "senha", "senhaboa123");
    await press(tree, "Entrar");
    expect((mockSignIn.mock.calls[0]![0] as { kind: string }).kind).toBe("cnpj");
  });
});

describe("Criar conta (issues #181 e #183)", () => {
  it("o tipo do tour vem marcado; estabelecimento pede e-mail e recebe o código depois de criar", async () => {
    const send = jest.spyOn(apiEmailVerifier, "send").mockResolvedValue({ email: "c***@p***.com.br", expiresInS: 900, resendInS: 60 });
    const tree = await render(<SignUpForm />);
    expect(tree.queryAll((n) => n.type === "TestOptions")[0]!.props.value).toBe("company");
    expect([...new Set(fieldIds(tree))]).toEqual(["cadastro-name", "cadastro-document", "cadastro-email", "cadastro-password"]);
    await type(tree, "cadastro-name", "Padaria");
    await type(tree, "cadastro-document", "11222333000181");
    await type(tree, "cadastro-email", " Contato@Padaria.com.br ");
    await type(tree, "cadastro-password", "senhaboa123");
    await press(tree, "Li e concordo");
    await press(tree, "Criar conta");
    const input = mockSignUp.mock.calls[0]![0] as { role: string; document: { kind: string; digits: string } };
    expect([input.role, input.document.kind, input.document.digits]).toEqual(["company", "cnpj", "11222333000181"]);
    expect(send).toHaveBeenCalledWith("contato@padaria.com.br");
    expect(signupEmailMemory.get()).toBe("contato@padaria.com.br");
    expect(mockReload).toHaveBeenCalled();
  });
  it("ela pode trocar para usuária: some o e-mail e não há código", async () => {
    const send = jest.spyOn(apiEmailVerifier, "send");
    const tree = await render(<SignUpForm />);
    await act(async () => tree.queryAll((n) => n.type === "TestOptions")[0]!.props.onChange("user"));
    expect([...new Set(fieldIds(tree))]).toEqual(["cadastro-name", "cadastro-document", "cadastro-password"]);
    await type(tree, "cadastro-name", "Ana");
    await type(tree, "cadastro-document", "52998224725");
    await type(tree, "cadastro-password", "senhaboa123");
    await press(tree, "Li e concordo");
    await press(tree, "Criar conta");
    expect((mockSignUp.mock.calls[0]![0] as { role: string }).role).toBe("user");
    expect(send).not.toHaveBeenCalled();
  });
});

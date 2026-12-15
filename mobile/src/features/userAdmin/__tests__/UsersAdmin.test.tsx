import * as Clipboard from "expo-clipboard";
import { act } from "react";
import { createRoot } from "test-renderer";
import { userAdminRepository, type AccessCodeRecord } from "../data/userAdminRepository";
import { UsersAdmin } from "../components/UsersAdmin";

jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "request-idempotency-key-1234" }));
jest.mock("../data/userAdminRepository", () => ({
  userAdminRepository: {
    list: jest.fn(),
    issueResearcherCode: jest.fn(),
    issueAdminInvite: jest.fn(),
    accessCodes: jest.fn(),
    revokeAccessCode: jest.fn(),
    update: jest.fn(),
  },
}));
jest.mock("@/shared/ui/ActionButton", () => ({
  ActionButton: (props: { testID?: string; label: string; onPress?: () => void }) => {
    const { createElement } = jest.requireActual<typeof import("react")>("react");
    return createElement("TestButton", props);
  },
}));

const activeCode: AccessCodeRecord = {
  id: "a".repeat(64),
  type: "researcher",
  state: "issued",
  createdAt: "2026-12-13T10:00:00.000Z",
  expiresAt: "2026-12-20T10:00:00.000Z",
  redeemedAt: null,
};

const repo = jest.mocked(userAdminRepository);
const button = (tree: ReturnType<typeof createRoot>["container"], id: string) =>
  tree.queryAll((node) => node.type === "TestButton" && node.props.testID === id)[0];

async function render(view: "all" | "list" | "permissions" = "all", onNew?: () => void) {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<UsersAdmin view={view} onNew={onNew} />));
  return root;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  repo.list.mockResolvedValue([]);
  repo.accessCodes.mockResolvedValue([]);
  repo.issueResearcherCode.mockResolvedValue({
    id: "b".repeat(64),
    code: "PH-2345-6789-ABCD",
    expiresAt: "2026-12-20T10:00:00.000Z",
  });
  repo.issueAdminInvite.mockResolvedValue({
    id: "c".repeat(64),
    code: "AD-2345-6789-ABCD",
    expiresAt: "2026-12-14T10:00:00.000Z",
  });
  repo.revokeAccessCode.mockResolvedValue();
});

afterEach(() => jest.useRealTimers());

describe("gerenciamento de códigos de acesso", () => {
  it("emite convite vinculado a CPF válido e permite copiar o código recém-gerado", async () => {
    const root = await render("permissions");
    const adminType = button(root.container, "tipo-codigo-acesso-admin");
    await act(async () => adminType!.props.onPress());

    const cpf = root.container.queryAll((node) => node.props.testID === "cpf-convite-admin" && typeof node.props.onChangeText === "function")[0]!;
    await act(async () => cpf.props.onChangeText("529.982.247-25"));
    await act(async () => button(root.container, "emitir-codigo-acesso")!.props.onPress());
    await act(async () => button(root.container, "confirm-issue-access-code-confirmar")!.props.onPress());

    expect(repo.issueAdminInvite).toHaveBeenCalledWith("52998224725", expect.any(String));
    expect(root.container.queryAll((node) => node.props.testID === "copiar-codigo-acesso")).toHaveLength(1);
    await act(async () => button(root.container, "copiar-codigo-acesso")!.props.onPress());
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith("AD-2345-6789-ABCD", { android: { isSensitive: true } });
    await act(async () => jest.runOnlyPendingTimers());
    await act(async () => root.unmount());
  });

  it("lista metadados e cancela um código ainda ativo após confirmação", async () => {
    repo.accessCodes
      .mockResolvedValueOnce([activeCode])
      .mockResolvedValueOnce([{ ...activeCode, state: "revoked" }]);
    const root = await render("permissions");
    expect(root.container.queryAll((node) => node.props.testID === `cancelar-codigo-${activeCode.id}`)).toHaveLength(1);

    await act(async () => button(root.container, `cancelar-codigo-${activeCode.id}`)!.props.onPress());
    await act(async () => button(root.container, "confirm-revoke-access-code-confirmar")!.props.onPress());

    expect(repo.revokeAccessCode).toHaveBeenCalledWith("researcher", activeCode.id);
    expect(JSON.stringify(root.container.toJSON())).toContain("Pesquisadora · Cancelado");
    await act(async () => jest.runOnlyPendingTimers());
    await act(async () => root.unmount());
  });
});

describe("lista de usuárias", () => {
  it("mostra situação e acesso, permite detalhes sem expor documentos e abre novo acesso", async () => {
    repo.list.mockResolvedValue([{
      uid: "u1",
      name: "Mariana Silva",
      role: "user",
      admin: true,
      researcher: false,
      disabled: false,
      hasRecoveryEmail: true,
      point: null,
      createdAt: "2026-12-01T10:00:00.000Z",
      lastLogin: "2026-12-13T10:00:00.000Z",
    }]);
    const onNew = jest.fn();
    const root = await render("list", onNew);
    const rendered = JSON.stringify(root.container.toJSON());

    expect(rendered).toContain("Lista de Usuárias");
    expect(rendered).toContain("Mariana Silva");
    expect(rendered).toContain("Ativa · Administração");
    expect(rendered).toContain("E-mail de recuperação configurado");
    expect(rendered).not.toContain("CPF");

    const details = root.container.queryAll((node) => node.props.testID === "detalhes-u1")[0]!;
    const press = details.props.onPress ?? details.props.onClick;
    await act(async () => (press as () => void)());
    expect(JSON.stringify(root.container.toJSON())).toContain("Conta criada em");

    const newUser = root.container.queryAll((node) => node.props.testID === "nova-usuaria")[0]!;
    const onNewPress = newUser.props.onPress ?? newUser.props.onClick;
    await act(async () => (onNewPress as () => void)());
    expect(onNew).toHaveBeenCalledTimes(1);
    await act(async () => root.unmount());
  });
});

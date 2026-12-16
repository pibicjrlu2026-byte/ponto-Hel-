import * as Clipboard from "expo-clipboard";
import { act } from "react";
import { toastStore } from "@/shared/ui/toast";
import { createRoot } from "test-renderer";
import { userAdminRepository, type AccessCodeRecord } from "../data/userAdminRepository";
import type { AdminUser } from "../domain/users";
import { UsersAdmin } from "../components/UsersAdmin";

jest.mock("react-native-safe-area-context", () => jest.requireActual<{ default: object }>("react-native-safe-area-context/jest/mock").default);
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "request-idempotency-key-1234" }));
jest.mock("@/features/auth/hooks/AuthProvider", () => ({ useAuth: () => ({ user: { uid: "eu" } }) }));
jest.mock("@/features/fieldwork/components/ResearcherRequests", () => ({ ResearcherRequests: () => null }));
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
  redeemedBy: null,
  redeemedByName: null,
};

const codes = (items: AccessCodeRecord[]) => ({ items, page: 1, limit: 5, total: items.length, pages: 1 });
const users = (items: AdminUser[], pages = 1) => ({ items, page: 1, limit: 5, total: items.length, pages, counts: { todas: items.length, ativas: items.length, desativadas: 0, equipe: 0 } });
const repo = jest.mocked(userAdminRepository);
const button = (tree: ReturnType<typeof createRoot>["container"], id: string) =>
  tree.queryAll((node) => node.type === "TestButton" && node.props.testID === id)[0];

/** Toca num link ou linha, que não são o botão simulado. */
const tap = (tree: ReturnType<typeof createRoot>["container"], id: string) => {
  const node = tree.queryAll((n) => n.props.testID === id)[0];
  const press = node?.props.onPress ?? node?.props.onClick;
  if (typeof press !== "function") throw new Error(`Ação não encontrada: ${id}`);
  press();
};

async function render(view: "list" | "permissions") {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<UsersAdmin view={view} />));
  return root;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  repo.list.mockResolvedValue(users([]));
  repo.accessCodes.mockResolvedValue(codes([]));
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
    await act(async () => tap(root.container, "tipo-codigo-acesso-admin"));

    const cpf = root.container.queryAll((node) => node.props.testID === "cpf-convite-admin" && typeof node.props.onChangeText === "function")[0]!;
    await act(async () => cpf.props.onChangeText("529.982.247-25"));
    await act(async () => button(root.container, "emitir-codigo-acesso")!.props.onPress());
    await act(async () => button(root.container, "confirm-issue-access-code-confirmar")!.props.onPress());

    expect(repo.issueAdminInvite).toHaveBeenCalledWith("52998224725", expect.any(String));
    const copy = `copiar-${"c".repeat(64)}`;
    expect(root.container.queryAll((node) => node.props.testID === copy)).toHaveLength(1);
    await act(async () => button(root.container, copy)!.props.onPress());
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith("AD-2345-6789-ABCD", { android: { isSensitive: true } });
    expect(JSON.stringify(root.container.toJSON())).toContain("Código copiado.");
    await act(async () => jest.runOnlyPendingTimers());
    await act(async () => root.unmount());
  });

  it("lista metadados e cancela um código ainda ativo após confirmação", async () => {
    repo.accessCodes
      .mockResolvedValueOnce(codes([activeCode]))
      .mockResolvedValueOnce(codes([{ ...activeCode, state: "revoked" }]));
    const root = await render("permissions");
    expect(root.container.queryAll((node) => node.props.testID === `cancelar-codigo-${activeCode.id}`)).toHaveLength(1);

    await act(async () => tap(root.container, `cancelar-codigo-${activeCode.id}`));
    await act(async () => button(root.container, "confirm-revoke-access-code-confirmar")!.props.onPress());

    expect(repo.revokeAccessCode).toHaveBeenCalledWith("researcher", activeCode.id);
    expect(JSON.stringify(root.container.toJSON())).toContain("Pesquisadora · Cancelado");
    await act(async () => jest.runOnlyPendingTimers());
    await act(async () => root.unmount());
  });
});

const mariana: AdminUser = { uid: "u1", name: "Mariana Silva", role: "user", admin: false, researcher: false, disabled: false, hasRecoveryEmail: false, point: null, createdAt: "2026-12-01T10:00:00.000Z", lastLogin: null };

describe("lista de usuárias", () => {
  it("mostra acesso e situação, sem documento nem contagem, e abre a edição", async () => {
    repo.list.mockResolvedValue(users([mariana]));
    const root = await render("list");
    const text = JSON.stringify(root.container.toJSON());
    expect(text).toContain("Mariana Silva");
    expect(text).toContain("Usuária • Ativa");
    expect(text).not.toMatch(/CPF|Nova/);

    await act(async () => tap(root.container, "editar-u1"));
    const open = JSON.stringify(root.container.toJSON());
    expect(open).toContain("Editar usuária");
    expect(open).toContain("Sem e-mail cadastrado");
    expect(button(root.container, "salvar-u1")!.props.disabled).toBe(true);
    await act(async () => root.unmount());
  });

  it("desativa depois de confirmar e avisa que deu certo", async () => {
    repo.list.mockResolvedValue(users([mariana]));
    repo.update.mockResolvedValue(["disabled"]);
    const root = await render("list");
    await act(async () => tap(root.container, "editar-u1"));
    await act(async () => tap(root.container, "desativar-u1"));
    expect(repo.update).not.toHaveBeenCalled();
    await act(async () => button(root.container, "confirmar-desativar-u1-confirmar")!.props.onPress());
    expect(repo.update).toHaveBeenCalledWith("u1", { disabled: true });
    expect(toastStore.current()?.text).toBe("Conta desativada.");
    act(() => toastStore.dismiss());
    await act(async () => jest.runOnlyPendingTimers());
    await act(async () => root.unmount());
  });

  it("já deixa a próxima página carregada", async () => {
    repo.list.mockResolvedValue(users([mariana], 3));
    const root = await render("list");
    expect(repo.list.mock.calls.map(([query]) => query.page)).toEqual([1, 2]);
    await act(async () => root.unmount());
  });
});

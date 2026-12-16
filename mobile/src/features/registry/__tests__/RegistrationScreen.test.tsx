import { act } from "react";
import { createRoot } from "test-renderer";

const mockSave = jest.fn(async (_d: { id: string; step: number; form: { name: string } }) => ({}));
const mockRemove = jest.fn(async (_id: string) => ({}));
const mockList = jest.fn(async (): Promise<unknown[]> => []);
const mockRegister = jest.fn();
const mockParams: { rascunho?: string } = {};
const mockStore = new Map<string, string>();
jest.mock("expo-router", () => ({ useRouter: () => ({ back: jest.fn(), canGoBack: () => true, replace: jest.fn(), push: jest.fn() }), useLocalSearchParams: () => mockParams }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
jest.mock("react-native-safe-area-context", () => jest.requireActual<{ default: object }>("react-native-safe-area-context/jest/mock").default);
jest.mock("@/shared/firebase/client", () => ({ getFirebase: () => ({}) }));
jest.mock("@/features/auth/hooks/AuthProvider", () => {
  const value = { user: { uid: "ana" }, profile: { name: "Ana" }, admin: false };
  return { useAuth: () => value };
});
jest.mock("@/features/fieldwork/hooks/useResearcher", () => ({ useResearcher: () => ({ status: "researcher" }) }));
jest.mock("@/features/fieldwork/data/fieldPosition", () => ({ readFieldPosition: async () => null }));
jest.mock("@/shared/api/client", () => {
  class ApiError extends Error {
    status = 400;
  }
  return {
    ApiError,
    apiRequest: (path: string, o?: { body: never }) => {
      if (path.endsWith("save-draft")) return mockSave(o!.body);
      if (path.endsWith("delete-draft")) return mockRemove((o!.body as { id: string }).id);
      if (path.endsWith("drafts")) return mockList().then((drafts) => ({ drafts }));
      return mockRegister(o?.body);
    },
  };
});
jest.mock("@/shared/hooks/useGuardedAction", () => ({
  useGuardedAction: <A extends unknown[]>(fn: (...args: A) => Promise<unknown>) => ({ trigger: fn, isRunning: false }),
}));

import { saveDraft } from "../data/drafts";
import { RegistrationScreen } from "../components/RegistrationScreen";
import { emptyRegistration } from "../domain/registry";
import { toDraftForm } from "../domain/registrationSteps";

type Root = ReturnType<typeof createRoot>;
const all = (r: Root, id: string) => r.container.queryAll((n) => n.props.testID === id);
const text = (r: Root) => JSON.stringify(r.container.toJSON());
const press = (r: Root, id: string) => act(async () => {
  const node = all(r, id).find((n) => n.props.onPress ?? n.props.onClick)!;
  (node.props.onPress ?? node.props.onClick)({ stopPropagation: () => undefined });
});
const type = (r: Root, id: string, value: string) => act(async () => all(r, id).find((n) => n.props.onChangeText)!.props.onChangeText(value));
async function render() {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<RegistrationScreen />));
  await act(async () => undefined);
  return root;
}
const complete = { ...emptyRegistration("Maceió", "AL"), name: "Padaria", shopType: "mercadinho" as const, street: "Rua A", district: "Centro", staff: "2a5" as const, womenOnStaff: "sim" as const, adhesion: 4 as const, cnpj: "11.222.333/0001-81" };
const draft = { id: "rascunho-1", step: 5, form: toDraftForm(complete), position: null, name: "Padaria", createdByName: "Ana", mine: true, updatedAt: "2026-12-16T10:00:00.000Z" };

beforeEach(() => {
  mockStore.clear();
  delete mockParams.rascunho;
  mockSave.mockReset().mockResolvedValue({});
  mockRemove.mockReset().mockResolvedValue({});
  mockList.mockReset().mockResolvedValue([]);
  mockRegister.mockReset();
});

describe("cadastro em etapas, na tela", () => {
  it("não avança com erro e guarda o rascunho ao sair no meio", async () => {
    const root = await render();
    await press(root, "etapa-continuar");
    expect(text(root)).toContain("Informe o nome do ponto de acolhimento.");
    expect(text(root)).toContain("Etapa 1 de 6");
    await type(root, "cadastro-nome", "Padaria");
    await act(async () => root.unmount());
    expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ step: 0, form: expect.objectContaining({ name: "Padaria" }) }));
  });

  it("CNPJ completo já guarda o rascunho; abrir e sair sem mexer não guarda nada", async () => {
    const untouched = await render();
    await act(async () => untouched.unmount());
    expect(mockSave).not.toHaveBeenCalled();
    const root = await render();
    await type(root, "cadastro-cnpj", "11222333000181");
    expect(mockSave).toHaveBeenCalledTimes(1);
    await act(async () => root.unmount());
    expect(mockSave).toHaveBeenCalledTimes(1);
  });

  it("continua o rascunho de onde parou, envia e mostra a senha do primeiro login", async () => {
    mockParams.rascunho = draft.id;
    mockList.mockResolvedValue([draft]);
    mockRegister.mockResolvedValue({ id: draft.id, created: true, access: { document: "11222333000181", password: "kmtr-4829-pxhw" } });
    const root = await render();
    expect(text(root)).toContain("Confira antes de enviar");
    await press(root, "cadastro-enviar");
    expect(mockRegister).toHaveBeenCalledWith(expect.objectContaining({ id: draft.id, name: "Padaria" }));
    expect(text(root)).toContain("kmtr-4829-pxhw");
    expect(text(root)).toContain("11.222.333/0001-81");
    await act(async () => root.unmount());
    // Enviado: sair da tela não recria o rascunho.
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("sem internet, o rascunho fica no aparelho e sobe depois", async () => {
    mockSave.mockRejectedValueOnce(new Error("sem rede"));
    expect(await saveDraft("ana", { id: draft.id, step: 1, form: draft.form, position: null })).toBe(true);
    expect([...mockStore.values()].join()).toContain("rascunho-1");
    mockParams.rascunho = draft.id;
    mockList.mockResolvedValue([draft]);
    const root = await render();
    expect(mockSave).toHaveBeenCalledTimes(2);
    expect([...mockStore.values()].join()).not.toContain("rascunho-1");
    await act(async () => root.unmount());
  });
});

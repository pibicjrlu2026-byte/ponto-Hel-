import { act } from "react";
import { createRoot } from "test-renderer";
import { ApiError } from "@/shared/api/client";
import { RegistryTab } from "../components/RegistryTab";
import { registryApi } from "../data/registryApi";
import type { RegistryItem } from "../domain/registry";

jest.mock("react-native-safe-area-context", () => jest.requireActual<{ default: object }>("react-native-safe-area-context/jest/mock").default);
jest.mock("@/shared/ui/ActionButton", () => ({
  ActionButton: (props: { testID?: string }) => jest.requireActual<typeof import("react")>("react").createElement("TestButton", props),
}));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));
jest.mock("@/shared/crypto", () => ({ randomUUID: () => "k", sha256Hex: jest.fn() }));
jest.mock("@/features/auth/hooks/AuthProvider", () => ({ useAuth: () => ({ user: { uid: "adm" }, profile: { name: "Adm" } }) }));
jest.mock("@/features/fieldwork/data/fieldworkRepository", () => ({ firestoreFieldworkRepository: {} }));
jest.mock("../data/registrationQueue", () => ({ registrationQueue: () => ({ list: async () => [], remove: jest.fn() }), syncAll: async () => ({ left: [], sent: 0 }) }));
jest.mock("../data/registryApi", () => ({ registryApi: { list: jest.fn(), updatePoint: jest.fn() } }));
const mockToast = jest.fn();
jest.mock("@/shared/ui/toast", () => ({ showToast: (m: string) => mockToast(m) }));

const api = jest.mocked(registryApi);
const point = (id: string, name: string): RegistryItem => ({ id, kind: "point", visitId: null, name, status: "bloqueado", activity: "", address: "Rua A", hours: "", schedule: null, coordinates: null, createdAt: null, registeredBy: "O próprio ponto", mine: false, contact: { cnpj: null, phone: null, email: null }, profile: null, validatedBy: null, inviteCode: null, onMap: false, rejectReason: null, resubmitted: false, edit: null });
const page = (items: RegistryItem[]) => ({ items, page: 1, limit: 5, total: items.length, pages: 1, counts: { todos: items.length, pendentes: 0, aguardando: 0, ativos: 0, desativados: items.length } });

type Root = ReturnType<typeof createRoot>;
const find = (root: Root, id: string) => root.container.queryAll((n) => n.props.testID === id)[0];
const press = (root: Root, id: string) => act(async () => {
  const node = find(root, id);
  const run = node?.props.onPress ?? node?.props.onClick;
  if (typeof run !== "function") throw new Error(`Ação não encontrada: ${id}`);
  run();
});

async function editAndSave(error: ApiError) {
  api.list.mockResolvedValue(page([point("a", "Padaria"), point("b", "Farmácia")]));
  api.updatePoint.mockRejectedValue(error);
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<RegistryTab admin onReport={jest.fn()} />));
  await press(root, "abrir-a");
  const name = root.container.queryAll((n) => n.props.value === "Padaria" && typeof n.props.onChangeText === "function")[0]!;
  await act(async () => name.props.onChangeText("Padaria Nova"));
  // A busca seguinte não volta: o item tem de sair antes dela.
  api.list.mockReturnValue(new Promise(() => undefined));
  await press(root, "salvar-ponto-a");
  await act(async () => jest.runOnlyPendingTimers());
  return root;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

it.each(["POINT_NOT_FOUND_IN_DATABASE", "EXTERNAL_GEOGRAPHIC_POINT"])("%s: avisa, fecha a edição e tira o item da lista na hora", async (code) => {
  const root = await editAndSave(new ApiError(404, "Ponto não encontrado na base de dados.", code));
  expect(api.updatePoint).toHaveBeenCalledWith("a", { name: "Padaria Nova" });
  expect([find(root, "abrir-a"), find(root, "salvar-ponto-a")]).toEqual([undefined, undefined]);
  expect(find(root, "abrir-b")).toBeTruthy();
  expect(mockToast).toHaveBeenCalledWith("Ponto não encontrado na base de dados.");
  await act(async () => root.unmount());
});

it("outro erro mantém a edição aberta, com a mensagem", async () => {
  const root = await editAndSave(new ApiError(0, "Sem conexão com o servidor"));
  expect(JSON.stringify(root.container.toJSON())).toContain("Sem conexão com o servidor");
  expect(find(root, "salvar-ponto-a")).toBeTruthy();
  expect(find(root, "abrir-a")).toBeTruthy();
  expect(mockToast).not.toHaveBeenCalled();
  await act(async () => root.unmount());
});

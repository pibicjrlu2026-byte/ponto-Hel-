import { act } from "react";
import { Alert } from "react-native";
import { createRoot, type TestInstance } from "test-renderer";
import { PendingHelpCard } from "../components/PendingHelpCard";
import { pendingHelpStore } from "../data/pendingHelpStore";
import type { PendingHelp } from "../domain/pendingHelp";
import { cancelHelp, helpQueue } from "../useCases/helpService";

jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(async () => null), setItemAsync: jest.fn(async () => undefined), deleteItemAsync: jest.fn(async () => undefined) }));
jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));
jest.mock("@/features/auth/hooks/AuthProvider", () => ({ useAuth: () => ({ user: { uid: "ana" } }) }));
jest.mock("@/shared/ui/confirm", () => ({ confirmDialog: jest.fn(async () => true) }));
jest.mock("@/shared/a11y/announce", () => ({ announce: jest.fn() }));
jest.mock("../useCases/helpService", () => ({
  helpQueue: { flush: jest.fn(async () => "pending"), discard: jest.fn() },
  cancelHelp: jest.fn(async () => ({ stopped: true, closed: false })),
}));

const pending: PendingHelp = { key: "pedido-uuid-0001", uid: "ana", coords: null, recordedAt: new Date(2026, 11, 9, 14, 30).getTime(), pointId: "loja", role: "nearest" };
const roots: ReturnType<typeof createRoot>[] = [];
const newRoot = () => {
  const root = createRoot();
  roots.push(root);
  return root;
};
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const byId = (root: ReturnType<typeof createRoot>, id: string) => root.container.queryAll((n: TestInstance) => n.props.testID === id)[0];
const texts = (root: ReturnType<typeof createRoot>) =>
  root.container.queryAll((n: TestInstance) => typeof n.props.children === "string").map((n) => n.props.children as string);

describe("cartão do alerta que ainda não saiu (issue #75)", () => {
  beforeEach(() => jest.clearAllMocks());
  afterEach(async () => {
    roots.splice(0).forEach((r) => act(() => r.unmount()));
    await act(() => pendingHelpStore.clear());
  });

  it("só aparece com pedido guardado, diz que não saiu (o 190 fica só no botão fixo do mapa)", async () => {
    const root = newRoot();
    act(() => root.render(<PendingHelpCard />));
    expect(byId(root, "pending-help")).toBeUndefined();
    await act(() => pendingHelpStore.save(pending));
    expect(texts(root)).toEqual(expect.arrayContaining(["O alerta ainda não saiu"]));
    expect(texts(root).join(" ")).toMatch(/guardado às 14:30/);
    expect(byId(root, "pending-call-190")).toBeUndefined();
  });

  it("tentar agora reenvia e avisa se ainda está sem conexão", async () => {
    const root = newRoot();
    await act(() => pendingHelpStore.save(pending));
    act(() => root.render(<PendingHelpCard />));
    act(() => byId(root, "pending-retry")!.props.onClick());
    await flush();
    expect(helpQueue.flush).toHaveBeenCalledTimes(1);
    expect(texts(root)).toEqual(expect.arrayContaining(["Ainda sem conexão. Vamos continuar tentando."]));
  });

  it("cancelar apaga o pedido e encerra pela mesma chave o que tiver chegado", async () => {
    jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    (helpQueue.discard as jest.Mock).mockImplementation(async () => {
      await pendingHelpStore.clear();
      return pending;
    });
    const root = newRoot();
    await act(() => pendingHelpStore.save(pending));
    act(() => root.render(<PendingHelpCard />));
    act(() => byId(root, "pending-cancel")!.props.onClick());
    await flush();
    await flush();
    expect(cancelHelp).toHaveBeenCalledWith("ana", { key: "pedido-uuid-0001", pointId: "loja" });
    expect(Alert.alert).toHaveBeenCalledWith("Alerta cancelado", "O alerta não vai sair.");
    expect(byId(root, "pending-help")).toBeUndefined();
  });
});

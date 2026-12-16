import { act } from "react";
import { Alert } from "react-native";
import { createRoot, type TestInstance } from "test-renderer";
import { activeHelpStore } from "../domain/activeHelp";
import { HelpButton } from "../components/HelpButton";
import { helpQueue } from "../useCases/helpService";

jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));
jest.mock("@/features/auth/hooks/AuthProvider", () => ({
  useAuth: () => ({ user: { uid: "u1" }, profile: { name: "Ana", role: "user" }, verified: true }),
}));
jest.mock("@/features/contacts/data/contactsRepository", () => ({ firestoreContactsRepository: { list: jest.fn(async () => []) } }));
jest.mock("@/shared/ui/confirm", () => ({ confirmDialog: jest.fn(async () => true) }));
jest.mock("../useCases/helpService", () => ({ CONTACTS_TIMEOUT_MS: 5000, helpQueue: { send: jest.fn(), flush: jest.fn(async () => "pending") } }));
jest.mock("@/shared/a11y/announce", () => ({ announce: jest.fn() }));

const roots: ReturnType<typeof createRoot>[] = [];
const newRoot = () => {
  const root = createRoot();
  roots.push(root);
  return root;
};
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

function press(root: ReturnType<typeof createRoot>) {
  // O Pressable vira uma View com onClick no renderizador de teste.
  const button = root.container.queryAll((n: TestInstance) => n.props.testID === "help-button")[0];
  if (!button) throw new Error("botão não encontrado");
  act(() => button.props.onClick());
}

describe("HelpButton (issue #157)", () => {
  beforeEach(() => jest.clearAllMocks());
  afterEach(() => roots.splice(0).forEach((r) => act(() => r.unmount())));

  it("mostra a falha com tentar de novo e 190 quando o envio dá erro", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    (helpQueue.send as jest.Mock).mockRejectedValueOnce(new Error("sem internet"));
    const root = newRoot();
    act(() => root.render(<HelpButton point={{ id: "p1", name: "Padaria" }} role="nearest" coords={null} />));
    press(root);
    await flush();
    await flush();
    expect(alert).toHaveBeenCalledTimes(1);
    const [title, , buttons] = alert.mock.calls[0]!;
    expect(title).toMatch(/não conseguimos enviar/i);
    expect((buttons ?? []).map((b) => b.text)).toEqual(["Fechar", "Tentar de novo", "Ligar 190"]);
  });

  it("sem conexão diz que o alerta ainda não saiu e o \"Tentar de novo\" reenvia o mesmo pedido (issue #75)", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    (helpQueue.send as jest.Mock).mockRejectedValueOnce(new Error("sem internet"));
    const root = newRoot();
    act(() => root.render(<HelpButton point={{ id: "p1", name: "Padaria" }} role="nearest" coords={null} />));
    press(root);
    await flush();
    await flush();
    const [, message, buttons] = alert.mock.calls[0]!;
    expect(message).toMatch(/ainda não saiu/i);
    expect(message).toContain("190");
    act(() => buttons!.find((b) => b.text === "Tentar de novo")!.onPress!());
    expect(helpQueue.flush).toHaveBeenCalledTimes(1);
    expect(helpQueue.send).toHaveBeenCalledTimes(1);
  });

  it("confirma o envio quando dá certo", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    (helpQueue.send as jest.Mock).mockResolvedValueOnce({ sent: 1, failed: 0, pointId: "p1" });
    const root = newRoot();
    act(() => root.render(<HelpButton point={{ id: "p1", name: "Padaria" }} role="nearest" coords={null} />));
    press(root);
    await flush();
    await flush();
    // O cartão do alerta ativo já conta o resultado: nenhuma janela para fechar.
    expect(alert).not.toHaveBeenCalled();
    expect(activeHelpStore.get()).toMatchObject({ pointId: "p1", pointName: "Padaria" });
    act(() => root.render(<HelpButton point={{ id: "p1", name: "Padaria" }} role="nearest" coords={null} again />));
    expect(JSON.stringify(root.container.toJSON())).toContain("Enviar outro alerta");
    act(() => activeHelpStore.set(null));
  });

  it("sem ponto na tela nem contatos, o alerta sai com a posição: o servidor acha o ponto, a qualquer distância", async () => {
    jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    (helpQueue.send as jest.Mock).mockResolvedValueOnce({ sent: 1, failed: 0, pointId: "p9" });
    const root = newRoot();
    act(() => root.render(<HelpButton point={null} role="nearest" coords={{ latitude: -23.5, longitude: -46.6 }} />));
    press(root);
    await flush();
    await flush();
    expect(helpQueue.send).toHaveBeenCalledWith(expect.objectContaining({ pointId: null, coords: { latitude: -23.5, longitude: -46.6 } }));
  });
});

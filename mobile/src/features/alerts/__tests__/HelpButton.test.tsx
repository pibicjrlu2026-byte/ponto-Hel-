import { act } from "react";
import { Alert } from "react-native";
import { createRoot, type TestInstance } from "test-renderer";
import { HelpButton } from "../components/HelpButton";
import { requestHelp } from "../useCases/helpService";

jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));
jest.mock("@/features/auth/hooks/AuthProvider", () => ({
  useAuth: () => ({ user: { uid: "u1" }, profile: { name: "Ana", role: "user" }, verified: true }),
}));
jest.mock("@/features/contacts/data/contactsRepository", () => ({ firestoreContactsRepository: { list: jest.fn(async () => []) } }));
jest.mock("@/shared/ui/confirm", () => ({ confirmDialog: jest.fn(async () => true) }));
jest.mock("../useCases/helpService", () => ({ requestHelp: jest.fn() }));
jest.mock("@/shared/a11y/announce", () => ({ announce: jest.fn() }));

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

function press(root: ReturnType<typeof createRoot>) {
  // O Pressable vira uma View com onClick no renderizador de teste.
  const button = root.container.queryAll((n: TestInstance) => n.props.testID === "help-button")[0];
  if (!button) throw new Error("botão não encontrado");
  act(() => button.props.onClick());
}

describe("HelpButton (issue #157)", () => {
  beforeEach(() => jest.clearAllMocks());

  it("mostra a falha com tentar de novo e 190 quando o envio dá erro", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    (requestHelp as jest.Mock).mockRejectedValueOnce(new Error("sem internet"));
    const root = createRoot();
    act(() => root.render(<HelpButton point={{ id: "p1", name: "Padaria" }} toDestination={false} coords={null} />));
    press(root);
    await flush();
    await flush();
    expect(alert).toHaveBeenCalledTimes(1);
    const [title, , buttons] = alert.mock.calls[0]!;
    expect(title).toMatch(/não conseguimos enviar/i);
    expect((buttons ?? []).map((b) => b.text)).toEqual(["Fechar", "Tentar de novo", "Ligar 190"]);
  });

  it("confirma o envio quando dá certo", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    (requestHelp as jest.Mock).mockResolvedValueOnce({ sent: 1, failed: 0, pointId: "p1" });
    const root = createRoot();
    act(() => root.render(<HelpButton point={{ id: "p1", name: "Padaria" }} toDestination={false} coords={null} />));
    press(root);
    await flush();
    await flush();
    expect(alert.mock.calls[0]![0]).toBe("Alerta enviado");
  });
});

import { act } from "react";
import { createRoot } from "test-renderer";
import { SessionsScreen } from "../components/SessionsScreen";
import { sessionsRepository } from "../data/sessionsRepository";

jest.mock("react-native-safe-area-context", () => jest.requireActual<{ default: object }>("react-native-safe-area-context/jest/mock").default);
jest.mock("../hooks/useAccountActions", () => ({ useAccountActions: () => ({ logout: { trigger: jest.fn() } }) }));
jest.mock("@/features/auth/hooks/AuthProvider", () => ({ useAuth: () => ({ user: { uid: "loja" }, profile: { name: "Padaria Sol" } }) }));
jest.mock("../hooks/useLoginDocument", () => ({ useLoginDocument: () => ({ label: "CNPJ", value: "11.222.333/0001-81", status: "ready" }) }));
jest.mock("@/shared/ui/Screen", () => ({ ...jest.requireActual<object>("@/shared/ui/Screen"), Screen: ({ children }: { children: unknown }) => children }));
jest.mock("../data/sessionsRepository", () => ({ sessionsRepository: { list: jest.fn() } }));

it("conectados e histórico ficam em abas separadas; quem saiu aparece como deslogado", async () => {
  jest.mocked(sessionsRepository.list).mockResolvedValue({
    active: [{ id: "atual-001", label: "Chrome · Android", createdAt: "2026-12-16T10:00:00Z", lastSeenAt: "2026-12-16T12:00:00Z", current: true }],
    history: [{ id: "antigo-01", label: "Safari · iPhone", createdAt: "2026-12-10T10:00:00Z", endedAt: "2026-12-11T10:00:00Z" }],
  });
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<SessionsScreen />));
  const text = () => JSON.stringify(root.container.toJSON());
  expect(text()).toContain("Padaria Sol · CNPJ 11.222.333/0001-81");
  expect(text()).toContain("Este aparelho");
  expect(text()).not.toContain("Deslogado");
  const tab = root.container.queryAll((n) => n.props.testID === "acessos-historico" && typeof n.props.onClick === "function")[0]!;
  await act(async () => tab.props.onClick({ nativeEvent: {} }));
  expect(text()).toContain("Deslogado");
  expect(text()).toContain("Safari · iPhone");
  expect(text()).not.toContain("Este aparelho");
  await act(async () => root.unmount());
});

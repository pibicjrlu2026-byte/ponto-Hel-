import { act } from "react";
import { createRoot, type TestInstance } from "test-renderer";
import { SentAlertsList } from "../components/SentAlertsList";
import type { AlertHistoryRepository, SentRequest } from "../domain/history";

jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));
jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));

const textOf = (n: TestInstance): string => n.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("");

const closed: SentRequest = {
  key: "k1",
  createdAtMs: Date.UTC(2026, 11, 8, 12),
  state: "closed",
  cancelledBySender: false,
  contacts: 1,
  point: { alertId: "k1_loja", pointId: "loja", pointName: "Padaria", status: "closed", outcomeType: "acolhida", rating: null, canRate: true },
};

async function render(repo: AlertHistoryRepository) {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<SentAlertsList repo={repo} />));
  const byId = (id: string) => root.container.queryAll((n) => n.props.testID === id)[0];
  // O Pressable vira uma View com onClick no renderizador de teste.
  const press = (id: string) => act(async () => byId(id)!.props.onClick());
  const text = () => root.container.queryAll((n) => n.type === "Text").map(textOf).join("\n");
  return { root, byId, press, text };
}

describe("alertas enviados e avaliação do atendimento (issue #185)", () => {
  it("avalia o atendimento encerrado uma vez e mostra a nota", async () => {
    const repo: AlertHistoryRepository = { listSent: jest.fn(async () => [closed]), rate: jest.fn(async () => undefined) };
    const { root, byId, press, text } = await render(repo);
    expect(text()).toContain("Padaria e 1 contato");
    expect(text()).toContain("Acolhida no local");
    await press("service-rate-open");
    await press("service-star-4");
    await act(async () => byId("service-comment")!.props.onChangeText("  Me receberam bem.  "));
    await press("service-rate-save");
    expect(repo.rate).toHaveBeenCalledWith("k1_loja", 4, "  Me receberam bem.  ");
    expect(byId("service-rating-given")).toBeTruthy();
    expect(text()).toContain("Me receberam bem.");
    expect(byId("service-rate-open")).toBeUndefined();
    act(() => root.unmount());
  });

  it("alerta em andamento não tem avaliação; erro ao carregar oferece tentar de novo", async () => {
    const open = { ...closed, state: "acknowledged" as const, point: { ...closed.point!, status: "acknowledged", canRate: false } };
    const ok = await render({ listSent: async () => [open], rate: jest.fn() });
    expect(ok.byId("service-rate-open")).toBeUndefined();
    expect(ok.text()).toContain("Em atendimento");
    act(() => ok.root.unmount());
    const failing = await render({ listSent: async () => Promise.reject(new Error("rede")), rate: jest.fn() });
    expect(failing.text()).toContain("Não foi possível carregar");
    act(() => failing.root.unmount());
  });
});

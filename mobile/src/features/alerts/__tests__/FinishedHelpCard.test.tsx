import { act } from "react";
import { createRoot } from "test-renderer";
import { FinishedHelpCard } from "../components/FinishedHelpCard";
import { justifyCancellation } from "../data/alertsApi";
import { finishedHelpStore, type FinishedHelp } from "../domain/activeHelp";

jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));
jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));
jest.mock("../data/alertsApi", () => ({ justifyCancellation: jest.fn(async () => ({ justified: true })) }));

async function render(finished: FinishedHelp) {
  finishedHelpStore.set(finished);
  const onDone = jest.fn();
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<FinishedHelpCard onDone={onDone} />));
  const byId = (id: string) => root.container.queryAll((n) => n.props.testID === id)[0];
  const press = (id: string) => act(async () => byId(id)!.props.onClick());
  return { byId, press, onDone };
}
const cancelled: FinishedHelp = { alertId: "k1", pointName: null, attended: true, cancelled: { askReasonKey: "k1" } };

beforeEach(() => jest.clearAllMocks());

describe("fim do alerta", () => {
  it("cancelado: sem avaliação, com aviso e justificativa", async () => {
    const s = await render(cancelled);
    expect(s.byId("service-star-5")).toBeUndefined();
    expect(s.byId("cancel-reason-warning")).toBeTruthy();
    await act(async () => s.byId("cancel-reason")!.props.onChangeText("Toquei sem querer"));
    await s.press("cancel-reason-send");
    expect(justifyCancellation).toHaveBeenCalledWith("k1", "Toquei sem querer");
    expect(finishedHelpStore.get()).toBeNull();
    expect(s.onDone).toHaveBeenCalled();
  });
  it("não justificar avisa o servidor e sai, mesmo sem internet", async () => {
    jest.mocked(justifyCancellation).mockRejectedValueOnce(new Error("rede"));
    const s = await render(cancelled);
    await s.press("cancel-reason-skip");
    expect(justifyCancellation).toHaveBeenCalledWith("k1", null);
    expect(finishedHelpStore.get()).toBeNull();
  });
  it("falha ao enviar a justificativa mantém o texto na tela", async () => {
    jest.mocked(justifyCancellation).mockRejectedValueOnce(new Error("rede"));
    const s = await render(cancelled);
    await act(async () => s.byId("cancel-reason")!.props.onChangeText("Estou bem"));
    await s.press("cancel-reason-send");
    expect(s.byId("cancel-reason")!.props.value).toBe("Estou bem");
    expect(s.onDone).not.toHaveBeenCalled();
  });
  it("\"Estou em segurança\" continua com a avaliação", async () => {
    const s = await render({ alertId: "k1_loja", pointName: "Padaria", attended: true });
    expect(s.byId("service-star-5")).toBeTruthy();
    expect(s.byId("cancel-reason")).toBeUndefined();
  });
});

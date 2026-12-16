import { act } from "react";
import { createRoot } from "test-renderer";
import type { MyPoint, PointInput, SaveOutcome } from "../domain/pointForm";

const mockLoad = jest.fn(async (_uid: string): Promise<MyPoint | null> => null);
const mockSave = jest.fn(async (_input: PointInput): Promise<SaveOutcome> => "created");
const mockPosition = jest.fn(async () => ({ latitude: -9.5, longitude: -35.7 }) as { latitude: number; longitude: number } | null);

jest.mock("../data/partnerRepository", () => ({
  firestorePartnerRepository: { load: (uid: string) => mockLoad(uid), save: (input: PointInput) => mockSave(input) },
}));
jest.mock("@/features/auth/hooks/AuthProvider", () => {
  const value = { user: { uid: "loja" }, profile: { name: "Padaria" }, reload: async () => undefined };
  return { useAuth: () => value };
});
jest.mock("@/shared/location/currentPosition", () => ({ requestCurrentPosition: (_ms?: number) => mockPosition() }));
jest.mock("@/shared/hooks/useGuardedAction", () => ({
  useGuardedAction: <A extends unknown[]>(fn: (...args: A) => Promise<unknown>) => ({ trigger: fn, isRunning: false }),
}));
jest.mock("@/shared/ui/ActionButton", () => ({
  ActionButton: (props: { testID?: string; label: string; onPress: () => void }) => {
    const { createElement } = jest.requireActual<typeof import("react")>("react");
    return createElement("TestButton", props);
  },
}));

import { PartnerPointForm } from "../components/PartnerPointForm";

type Tree = ReturnType<typeof createRoot>["container"];
const texts = (tree: Tree) => tree.queryAll((n) => n.type === "Text").map((n) => n.children.filter((c) => typeof c === "string").join(""));
const button = (tree: Tree, testID: string) => tree.queryAll((n) => n.type === "TestButton" && n.props.testID === testID)[0];
const labels = (tree: Tree) => tree.queryAll((n) => n.type === "TestButton").map((n) => n.props.label as string);
const press = async (tree: Tree, testID: string) => act(async () => button(tree, testID)!.props.onPress());
const input = (tree: Tree, testID: string) => tree.queryAll((n) => n.props.testID === testID && typeof n.props.onChangeText === "function")[0]!;
const type = async (tree: Tree, testID: string, value: string) => act(async () => input(tree, testID).props.onChangeText(value));

async function render() {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<PartnerPointForm />));
  return root.container;
}

const pending: MyPoint = { name: "Padaria", lat: -9.5, lng: -35.7, status: "pending", createdAt: new Date(0), cnpj: "11222333000181" };

beforeEach(() => {
  mockLoad.mockReset().mockResolvedValue(null);
  mockSave.mockReset().mockResolvedValue("created");
  mockPosition.mockReset().mockResolvedValue({ latitude: -9.5, longitude: -35.7 });
});

describe("Dados do ponto (issues #178 e #179)", () => {
  it("falha ao carregar mostra o erro e Tentar de novo, sem formulário nem Salvar", async () => {
    mockLoad.mockRejectedValueOnce({ code: "unavailable" });
    const tree = await render();
    expect(texts(tree)).toContain("Sem internet. Confira a conexão e tente de novo.");
    expect(button(tree, "point-save")).toBeUndefined();
    mockLoad.mockResolvedValueOnce(pending);
    await press(tree, "point-retry");
    expect(button(tree, "point-save")).toBeDefined();
    expect(input(tree, "point-cnpj").props.value).toBe("11.222.333/0001-81");
  });

  it("aplica as máscaras, marca a localização e salva com o horário do seletor", async () => {
    const tree = await render();
    await type(tree, "point-phone", "82999998888");
    expect(input(tree, "point-phone").props.value).toBe("(82) 99999-8888");
    await type(tree, "point-cnpj", "11222333000181");
    expect(input(tree, "point-cnpj").props.value).toBe("11.222.333/0001-81");
    await press(tree, "schedule-add");
    await press(tree, "point-locate");
    await press(tree, "point-save");
    expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ hours: "Seg a Sex 8h às 18h", phone: "(82) 99999-8888", cnpj: "11222333000181" }));
    expect(texts(tree).join(" ")).toMatch(/Cadastro enviado/);
  });

  it("salva sem marcar a localização, que é opcional", async () => {
    const tree = await render();
    expect(button(tree, "point-locate")!.props.label).toMatch(/opcional/);
    await type(tree, "point-cnpj", "11222333000181");
    await press(tree, "point-save");
    expect(mockPosition).not.toHaveBeenCalled();
    expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ lat: null, lng: null }));
  });

  it("erro ao salvar vira mensagem específica", async () => {
    mockLoad.mockResolvedValue(pending);
    mockSave.mockRejectedValueOnce({ code: "permission-denied" });
    const tree = await render();
    await press(tree, "point-save");
    expect(texts(tree).join(" ")).toMatch(/recusou a mudança/);
  });

  it("GPS negado explica e oferece Tentar de novo", async () => {
    mockPosition.mockResolvedValueOnce(null);
    const tree = await render();
    await press(tree, "point-locate");
    expect(texts(tree).join(" ")).toMatch(/Sem permissão de localização/);
    expect(button(tree, "point-locate")!.props.label).toBe("Tentar de novo");
  });

  it("ponto aprovado: a mudança vai para revisão, com a localização, e o CNPJ segue bloqueado", async () => {
    mockLoad.mockResolvedValue({ ...pending, status: "liberado", hours: "seg a sex 8h às 18h" });
    mockSave.mockResolvedValueOnce("review");
    const tree = await render();
    expect(button(tree, "point-locate")).toBeDefined();
    expect(input(tree, "point-cnpj").props.editable).toBe(false);
    expect(labels(tree)).toContain("Enviar para revisão");
    await type(tree, "point-name", "Padaria Nova");
    await press(tree, "point-save");
    expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ name: "Padaria Nova" }));
    expect(texts(tree).join(" ")).toMatch(/O mapa continua com os dados de antes/);
  });

  it("edição já em revisão: o formulário mostra o que foi pedido e deixa pedir de novo", async () => {
    mockLoad.mockResolvedValue({ ...pending, status: "liberado", pendingEdit: { name: "Padaria Nova" } });
    const tree = await render();
    expect(input(tree, "point-name").props.value).toBe("Padaria Nova");
    expect(texts(tree).join(" ")).toMatch(/Edição em revisão/);
    expect(labels(tree)).toContain("Enviar para revisão");
  });

  it("ponto bloqueado: salvar a correção pede nova análise", async () => {
    mockLoad.mockResolvedValue({ ...pending, status: "bloqueado" });
    mockSave.mockResolvedValue("resubmitted");
    const tree = await render();
    expect(labels(tree)).toContain("Salvar e pedir nova análise");
    await press(tree, "point-save");
    expect(texts(tree).join(" ")).toMatch(/vai analisar de novo/);
  });
});

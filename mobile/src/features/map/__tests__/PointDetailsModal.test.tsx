import { act } from "react";
import { createRoot, type TestInstance } from "test-renderer";
import type { SafePoint } from "@/features/points/domain/types";
import { NearestPointCard } from "../components/NearestPointCard";
import { PointDetailsModal } from "../components/PointDetailsModal";

jest.mock("@/shared/ui/confirm", () => ({ confirmDialog: jest.fn(async () => false) }));

function textOf(node: TestInstance): string {
  return node.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("");
}

const padaria: SafePoint = {
  id: "p1",
  name: "Padaria (teste)",
  activity: "Padaria",
  address: "Farol, Maceió",
  hours: "8h às 18h", schedule: null,
  phone: "(82) 3333-0000",
  latitude: -9.56,
  longitude: -35.78,
  training: { version: 2, completedAt: "2026-12-01T12:00:00.000Z", status: "em_dia" },
};

async function mount(element: React.ReactElement) {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(element));
  const texts = () => root.container.queryAll((n) => n.type === "Text").map(textOf);
  const find = (testID: string) => root.container.queryAll((n) => n.props.testID === testID && typeof n.props.onClick === "function")[0];
  const press = (testID: string) => act(async () => find(testID)!.props.onClick({ nativeEvent: {} }));
  return { root, texts, find, press };
}

describe("folha de detalhes do ponto (issue #186)", () => {
  const noon = () => new Date(2026, 11, 9, 12, 0);

  it("mostra nome, distância, endereço, horário e as ações", async () => {
    const { root, texts, find } = await mount(
      <PointDetailsModal point={padaria} distance={937} now={noon} onClose={jest.fn()} onGuide={jest.fn()} onReview={jest.fn()} onChoose={jest.fn()} />,
    );
    const all = texts().join("\n");
    expect(all).toContain("Padaria (teste)");
    expect(all).toContain("937 m");
    expect(all).toContain("Farol, Maceió");
    expect(all).toContain("Horário: 8h às 18h");
    expect(all).toContain("Ligar para o ponto: (82) 3333-0000");
    for (const id of ["details-guide", "details-choose", "review-open", "point-details-close"]) expect(find(id)).toBeDefined();
    act(() => root.unmount());
  });

  it("aberto ou fechado vem do horário estruturado quando há (issue #179)", async () => {
    const sabado = { ...padaria, schedule: [{ days: [6], open: "08:00", close: "12:00" }] };
    const { root, texts } = await mount(<PointDetailsModal point={sabado} distance={null} now={noon} onClose={jest.fn()} onGuide={jest.fn()} />);
    expect(texts().join("\n")).toContain("Fechado agora");
    act(() => root.unmount());
    const { root: root2, texts: texts2 } = await mount(<PointDetailsModal point={padaria} distance={null} now={noon} onClose={jest.fn()} onGuide={jest.fn()} />);
    expect(texts2().join("\n")).toContain("Aberto agora");
    act(() => root2.unmount());
  });

  it("sem conta e já escolhido: não mostra avaliar nem escolher", async () => {
    const { root, find } = await mount(<PointDetailsModal point={{ ...padaria, phone: null }} distance={null} now={noon} onClose={jest.fn()} onGuide={jest.fn()} />);
    expect(find("review-open")).toBeUndefined();
    expect(find("details-choose")).toBeUndefined();
    act(() => root.unmount());
  });

  it("fecha tocando fora e fecha antes de seguir para a rota", async () => {
    const onClose = jest.fn();
    const onGuide = jest.fn();
    const { root, press } = await mount(<PointDetailsModal point={padaria} distance={null} now={noon} onClose={onClose} onGuide={onGuide} />);
    await press("point-details-backdrop");
    expect(onClose).toHaveBeenCalledTimes(1);
    await press("details-guide");
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onGuide).toHaveBeenCalledWith(padaria);
    act(() => root.unmount());
  });

  it("fechada (sem ponto) não mostra nada", async () => {
    const { root, texts } = await mount(<PointDetailsModal point={null} distance={null} onClose={jest.fn()} onGuide={jest.fn()} />);
    expect(texts()).not.toContain("Padaria (teste)");
    act(() => root.unmount());
  });
});

describe("cartão do ponto mais próximo (issue #186)", () => {
  it("não mostra os detalhes no cartão; o botão abre a folha", async () => {
    const onDetails = jest.fn();
    const { root, texts, press } = await mount(<NearestPointCard point={padaria} distance={937} onGuide={jest.fn()} onDetails={onDetails} />);
    expect(texts().join("\n")).not.toContain("Farol, Maceió");
    await press("point-details");
    expect(onDetails).toHaveBeenCalled();
    act(() => root.unmount());
  });
});

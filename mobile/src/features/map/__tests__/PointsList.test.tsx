import { act } from "react";
import { createRoot, type TestInstance } from "test-renderer";
import type { SafePoint } from "@/features/points/domain/types";
import { PointsList } from "../components/PointsList";

function textOf(node: TestInstance): string {
  return node.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("");
}

const point = (over: Partial<SafePoint>): SafePoint => ({
  id: "p", name: "Ponto", activity: null, address: null, hours: null, schedule: null, phone: null, training: null, latitude: -9.56, longitude: -35.78, ...over,
});

const longe = point({ id: "longe", name: "Farmácia Longe", activity: "Farmácia", hours: "24h", latitude: -9.6 });
const perto = point({ id: "perto", name: "Padaria Perto", activity: "Padaria", hours: "horário comercial", latitude: -9.561 });
const me = { latitude: -9.56, longitude: -35.78 };

async function render(onChoose: (p: SafePoint) => void, onGuide: (p: SafePoint) => void = () => undefined) {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<PointsList visible points={[longe, perto]} me={me} onClose={() => undefined} onChoose={onChoose} onGuide={onGuide} />));
  const texts = () => root.container.queryAll((n) => n.type === "Text").map(textOf);
  const press = (match: (n: TestInstance) => boolean) => act(async () => root.container.queryAll((n) => match(n) && typeof n.props.onClick === "function")[0]!.props.onClick({ nativeEvent: {} }));
  return { root, texts, press };
}

describe("lista de pontos no mapa (issue #114)", () => {
  it("mostra aberto agora pelo horário estruturado (issue #179)", async () => {
    const sempre = point({ id: "sempre", name: "Sempre Aberto", schedule: [{ days: [0, 1, 2, 3, 4, 5, 6], open: "00:00", close: "24:00" }] });
    const root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => root.render(<PointsList visible points={[sempre]} me={me} onClose={() => undefined} onChoose={() => undefined} onGuide={() => undefined} />));
    expect(root.container.queryAll((n) => n.type === "Text").map(textOf).join("\n")).toContain("Aberto agora");
    act(() => root.unmount());
  });

  it("lista por distância, filtra por aberto agora e escolhe um ponto para a rota", async () => {
    const onChoose = jest.fn();
    const { root, texts, press } = await render(onChoose);
    const names = () => texts().filter((t) => t === longe.name || t === perto.name);
    expect(names()).toEqual(["Padaria Perto", "Farmácia Longe"]);
    expect(texts()).toContain("2 pontos, do mais perto ao mais longe.");
    expect(texts().join("\n")).toContain("Horário não informado");

    await press((n) => n.props.testID === "filter-open-now");
    expect(names()).toEqual(["Farmácia Longe"]);

    // A linha abre a folha de detalhes (issue #186); escolher fica nela.
    await press((n) => n.props.testID === "points-row-longe");
    expect(texts()).toContain("Horário: 24h");
    await press((n) => n.props.testID === "details-choose");
    expect(onChoose).toHaveBeenCalledWith(longe);
    act(() => root.unmount());
  });
});

describe("filtros da lista", () => {
  it("\"Todos\" nunca fica marcado junto com outro filtro, e dá para somar tipos", async () => {
    const { root, texts, press } = await render(jest.fn());
    const on = (id: string) => root.container.queryAll((n) => n.props.testID === `filter-${id}`)[0]!.props.accessibilityState?.checked ?? root.container.queryAll((n) => n.props.testID === `filter-${id}`)[0]!.props["aria-checked"];
    const tap = (id: string) => press((n) => n.props.testID === `filter-${id}`);
    expect(on("all")).toBe(true);
    await tap("farmacia");
    expect([on("all"), on("farmacia")]).toEqual([false, true]);
    expect(texts()).not.toContain(perto.name);
    // Todos os tipos marcados é o mesmo que "Todos".
    await tap("padaria");
    expect([on("all"), on("farmacia"), on("padaria")]).toEqual([true, false, false]);
    await tap("open-now");
    expect(on("all")).toBe(false);
    await tap("all");
    expect([on("all"), on("open-now")]).toEqual([true, false]);
    act(() => root.unmount());
  });
});

describe("lista abre os detalhes do ponto (issue #186)", () => {
  it("Me leve até lá na folha vai para a rota", async () => {
    const onGuide = jest.fn();
    const { root, press } = await render(jest.fn(), onGuide);
    await press((n) => n.props.testID === "points-row-perto");
    await press((n) => n.props.testID === "details-guide");
    expect(onGuide).toHaveBeenCalledWith(perto);
    act(() => root.unmount());
  });
});

describe("comércios em preparação", () => {
  it("mostra nome, bairro e etapa, sem endereço, depois dos pontos", async () => {
    const root = createRoot({ textComponentTypes: ["Text"] });
    const preparing = [{ name: "Mercado Sol", neighborhood: "Farol", stage: "em_formacao", label: "Em formação" }];
    await act(async () =>
      root.render(<PointsList visible points={[perto]} me={me} preparing={preparing} onClose={() => undefined} onChoose={() => undefined} onGuide={() => undefined} />),
    );
    const texts = root.container.queryAll((n) => n.type === "Text").map(textOf);
    expect(texts).toContain("Mercado Sol");
    expect(texts).toContain("Farol · Em formação");
    expect(texts.indexOf("Mercado Sol")).toBeGreaterThan(texts.indexOf("Padaria Perto"));
    await act(async () => root.unmount());
  });

  it("sem comércios em preparação, a seção não aparece", async () => {
    const { root, texts } = await render(() => undefined);
    expect(texts().some((t) => t.includes("Em preparação"))).toBe(false);
    await act(async () => root.unmount());
  });
});

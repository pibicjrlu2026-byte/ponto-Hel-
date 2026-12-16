import { act } from "react";
import { createRoot } from "test-renderer";
import { INSIGHTS_HELP } from "@/features/insights/domain/chartHelp";
import { REPORT_HELP } from "@/features/research/domain/reportHelp";
import { ChartCard } from "../ChartCard";
import { chartImage } from "../ChartImage";
import { imageFileName, wrapText, type ChartBlock } from "../chartSpec";

const mockSave = jest.fn(async (..._args: unknown[]): Promise<string | null> => "Imagem baixada.");
jest.mock("react-native-safe-area-context", () => jest.requireActual<{ default: object }>("react-native-safe-area-context/jest/mock").default);
jest.mock("../saveChartImage", () => ({ saveChartImage: (...args: unknown[]) => mockSave(...args) }));
jest.mock("@/shared/hooks/useGuardedAction", () => ({
  useGuardedAction: <A extends unknown[]>(fn: (...args: A) => Promise<unknown>) => ({ trigger: fn, isRunning: false }),
}));

const data = [{ id: "a", label: "Sim", count: 3 }, { id: "b", label: "Não", count: 1 }];
const blocks: ChartBlock[] = [
  { kind: "trend", style: "linha", data, unit: ["ponto", "pontos"] },
  { kind: "trend", style: "colunas", data, unit: ["ponto", "pontos"] },
  { kind: "donut", data, order: ["a", "b"] },
  { kind: "bars", data },
  { kind: "meter", label: "Nota", value: 70, max: 100, text: "70 de 100", mark: { value: 68, label: "Risco: 68" } },
  { kind: "numbers", items: [{ id: "t", label: "Tempo até encerrar", text: "4 min" }] },
];
type Root = ReturnType<typeof createRoot>;
const press = (r: Root, id: string) => act(async () => {
  const node = r.container.queryAll((n) => n.props.testID === id).find((n) => n.props.onPress ?? n.props.onClick)!;
  (node.props.onPress ?? node.props.onClick)({ stopPropagation: () => undefined });
});

describe("cartão de gráfico", () => {
  it("o (?) explica o que é, como ler e de onde vem", async () => {
    const root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => root.render(<ChartCard testID="c" title="Pedidos" context="30 dias" help={INSIGHTS_HELP.desfechos} blocks={[blocks[3]!]} />));
    await press(root, "c-ajuda");
    const text = JSON.stringify(root.container.toJSON());
    for (const part of ["O que mostra", "Como ler", "O que quer dizer cada nome", "De onde vêm os números", "Cuidado ao usar"]) expect(text).toContain(part);
    await act(async () => root.unmount());
  });

  it("a prévia baixa a imagem com o nome do gráfico", async () => {
    const root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => root.render(<ChartCard testID="c" title="Situação dos pontos" context="Todos" help={REPORT_HELP.situacao} blocks={[blocks[2]!]} />));
    await press(root, "c-imagem");
    const preview = root.container.queryAll((n) => n.props.accessibilityLabel === "Prévia: Situação dos pontos")[0]!;
    await act(async () => preview.props.onLayout({ nativeEvent: { layout: { width: 320 } } }));
    await press(root, "c-folha-salvar");
    expect(mockSave).toHaveBeenCalledWith(expect.anything(), expect.stringMatching(/^imagem-/), "ponto-helo-situacao-dos-pontos.png", expect.any(Number));
    expect(JSON.stringify(root.container.toJSON())).toContain("Imagem baixada.");
    await act(async () => root.unmount());
  });

  it("sem dados não oferece imagem, mas ainda explica", async () => {
    const root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => root.render(<ChartCard testID="c" title="X" context="" help={REPORT_HELP.equipe} blocks={[]} empty />));
    expect(root.container.queryAll((n) => n.props.testID === "c-imagem")).toHaveLength(0);
    expect(root.container.queryAll((n) => n.props.testID === "c-ajuda").length).toBeGreaterThan(0);
    await act(async () => root.unmount());
  });
});

describe("imagem do gráfico", () => {
  const base = { title: "Título", context: "30 dias", date: "16/12/2026" };
  it("cresce com o conteúdo e aceita todo tipo de gráfico", () => {
    const heights = blocks.map((b) => chartImage({ ...base, blocks: [b] }).height);
    for (const h of heights) expect(h).toBeGreaterThan(150);
    expect(chartImage({ ...base, blocks }).height).toBeGreaterThan(Math.max(...heights));
    expect(chartImage({ ...base, blocks: [{ kind: "meter", label: "Nota", value: null, max: 5, text: "sem dados" }] }).height).toBeGreaterThan(0);
  });
  it("nome de arquivo sem acento e texto quebrado em linhas", () => {
    expect(imageFileName("Adesão ao projeto, de 1 a 5")).toBe("ponto-helo-adesao-ao-projeto-de-1-a-5.png");
    expect(wrapText("um dois tres", 60, 10)).toEqual(["um dois", "tres"]);
    expect(wrapText("palavraenorme", 10, 10)).toEqual(["palavraenorme"]);
  });
});

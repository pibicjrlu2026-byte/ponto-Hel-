import { act } from "react";
import { createRoot } from "test-renderer";
import type { InsightsRepository } from "../data/insightsRepository";
import { dayKey, formatBreakdown, formatValue, metricsQuery, periodFor, type MetricsReport } from "../domain/insights";
import { useInsights } from "../hooks/useInsights";

jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));

type State = ReturnType<typeof useInsights>;
const mounted: { unmount(): void }[] = [];
afterEach(() => act(() => mounted.splice(0).forEach((r) => r.unmount())));

async function mount(repo: InsightsRepository, open: (url: string) => Promise<unknown>) {
  const ref: { current: State | null } = { current: null };
  function Harness() {
    ref.current = useInsights(repo, open, () => NOW);
    return null;
  }
  const root = createRoot();
  mounted.push(root);
  await act(async () => root.render(<Harness />));
  return () => ref.current!;
}

const NOW = Date.UTC(2026, 11, 8, 2); // ainda 7/12 em Maceió
const TZ = "America/Maceio";

describe("indicadores: domínio", () => {
  it("período em dias do fuso do território", () => {
    expect(dayKey(NOW, TZ)).toBe("2026-12-07");
    expect(periodFor("7d", NOW, TZ)).toEqual({ de: "2026-12-01", ate: "2026-12-07" });
    expect(periodFor("tudo", NOW, TZ)).toEqual({ de: null, ate: null });
  });
  it("monta a consulta", () => {
    expect(metricsQuery({ de: null, ate: null }, null)).toBe("");
    expect(metricsQuery({ de: "2026-12-01", ate: "2026-12-07" }, "maceio-parte-alta")).toBe("?de=2026-12-01&ate=2026-12-07&territorio=maceio-parte-alta");
  });
  it("formata valores e detalhamento", () => {
    expect(formatValue(null, "%")).toBe("sem dados");
    expect(formatValue(50, "%")).toBe("50%");
    expect(formatValue(83.3, "de 100")).toBe("83,3 de 100");
    expect(formatBreakdown({ liberado: 3, pending: 1, estudante: null })).toBe("liberados: 3 · pendentes: 1 · estudantes: —");
    expect(formatBreakdown(undefined)).toBeNull();
  });
});

const report: MetricsReport = {
  generatedAt: "2026-12-08T00:00:00.000Z",
  period: { de: null, ate: null, timeZone: TZ },
  territory: null,
  territories: [{ id: "maceio-parte-alta", name: "Maceió" }],
  indicators: [{ id: "pedidos_de_ajuda", label: "Pedidos", value: 2, unit: "pedidos", formula: "f", source: "s" }],
  series: { unit: "day", buckets: ["2026-12-05"], lines: [{ id: "pedidos", values: [2] }] },
};

describe("useInsights", () => {
  it("carrega os indicadores e abre o link de exportação no navegador", async () => {
    const repo: InsightsRepository = { metrics: jest.fn(async () => report), exportUrl: jest.fn(async () => "https://api/x?token=t") };
    const open = jest.fn(async () => undefined);
    const state = await mount(repo, open);
    expect(state().report).toBe(report);
    expect(repo.metrics).toHaveBeenLastCalledWith({ de: "2026-11-08", ate: "2026-12-07" }, null);
    await act(async () => {
      await state().download.trigger("alertas", "geojson");
    });
    expect(repo.exportUrl).toHaveBeenCalledWith("alertas", "geojson", { de: "2026-11-08", ate: "2026-12-07" }, null);
    expect(open).toHaveBeenCalledWith("https://api/x?token=t");
    await act(async () => state().setTerritory("maceio-parte-alta"));
    expect(repo.metrics).toHaveBeenLastCalledWith({ de: "2026-11-08", ate: "2026-12-07" }, "maceio-parte-alta");
    await act(async () => state().setPreset("tudo"));
    expect(repo.metrics).toHaveBeenLastCalledWith({ de: null, ate: null }, "maceio-parte-alta");
  });
  it("mostra erro se a API falha", async () => {
    const repo: InsightsRepository = { metrics: jest.fn(async () => { throw new Error("403"); }), exportUrl: jest.fn(async () => { throw new Error("x"); }) };
    const state = await mount(repo, jest.fn());
    expect(state().error).toBe("Não foi possível carregar os indicadores.");
    await act(async () => {
      await state().download.trigger("pontos", "csv");
    });
    expect(state().error).toBe("Não foi possível gerar o arquivo agora.");
  });
});

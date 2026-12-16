import { breakdownSlices, bucketLabel, seriesData, type Indicator } from "../domain/insights";

describe("dados dos gráficos de métricas", () => {
  it("rótulo de dia, semana e mês", () => {
    expect(bucketLabel("2026-12-05", "day")).toBe("5/12");
    expect(bucketLabel("2026-12-05", "week")).toBe("5/12");
    expect(bucketLabel("2026-12-01", "month")).toBe("dez/26");
  });
  it("série ausente vira zeros, sem quebrar o gráfico", () => {
    const series = { unit: "day" as const, buckets: ["2026-12-01", "2026-12-02"], lines: [{ id: "pedidos", values: [3, 0] }] };
    expect(seriesData(series, "pedidos").map((d) => d.count)).toEqual([3, 0]);
    expect(seriesData(series, "nova").map((d) => d.count)).toEqual([0, 0]);
  });
  it("detalhamento pronto para gráfico: rótulo legível e vazios fora", () => {
    const i: Indicator = { id: "x", label: "X", value: 1, unit: "", formula: "", source: "", breakdown: { policia: 2, saude: null, novo: 1 } };
    expect(breakdownSlices(i)).toEqual([{ id: "policia", label: "Polícia", count: 2 }, { id: "novo", label: "Novo", count: 1 }]);
    expect(breakdownSlices(undefined)).toEqual([]);
  });
});

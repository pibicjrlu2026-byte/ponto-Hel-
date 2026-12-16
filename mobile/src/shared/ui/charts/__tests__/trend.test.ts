import { areaPath, axisLabels, linePath, niceMax, trendPoints } from "../trend";

describe("gráfico no tempo", () => {
  it("topo do eixo é redondo, cobre o maior valor e divide ao meio sem quebrar", () => {
    expect([0, 1, 2].map(niceMax)).toEqual([2, 2, 2]);
    for (const max of [3, 5, 7, 9, 10, 11, 47, 99, 101, 850, 1234]) {
      const top = niceMax(max);
      expect(top).toBeGreaterThanOrEqual(max);
      expect(top % 2).toBe(0);
    }
  });
  it("pontos no centro de cada faixa, zero na base", () => {
    expect(trendPoints([0, 10], 100, 50, 10)).toEqual([{ x: 25, y: 50 }, { x: 75, y: 0 }]);
    expect(trendPoints([], 100, 50, 10)).toEqual([]);
  });
  it("linha e área; sem dados não desenha nada", () => {
    const pts = trendPoints([0, 10], 100, 50, 10);
    expect(linePath(pts)).toBe("M25.00 50.00L75.00 0.00");
    expect(areaPath(pts, 50)).toBe("M25.00 50.00L75.00 0.00L75.00 50.00L25.00 50.00Z");
    expect(areaPath([], 50)).toBe("");
  });
  it("rótulos do eixo sem amontoar", () => {
    expect(axisLabels(4)).toEqual([0, 1, 2, 3]);
    expect(axisLabels(30).length).toBeLessThanOrEqual(6);
    expect(axisLabels(0)).toEqual([]);
  });
});

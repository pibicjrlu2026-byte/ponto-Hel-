import { donutArcs, percent } from "../donut";

it("uma fatia por valor maior que zero, com o índice original", () => {
  expect(donutArcs([2, 0, 1], 100, 20).map((a) => a.index)).toEqual([0, 2]);
  expect(donutArcs([0, 0], 100, 20)).toEqual([]);
});

it("categoria única desenha o anel inteiro (um arco de 360° sumiria)", () => {
  expect(donutArcs([5], 100, 20)[0]!.path.match(/M/g)).toHaveLength(2);
});

it("percentual arredondado e sem divisão por zero", () => {
  expect(percent(1, 3)).toBe("33%");
  expect(percent(0, 0)).toBe("0%");
});

import { distanceInMeters, findNearest, formatDistance } from "@/domain/geo";

describe("geo", () => {
  const origin = { latitude: -9.5605, longitude: -35.7845 };

  it("calcula zero para o mesmo ponto", () => {
    expect(distanceInMeters(origin, origin)).toBe(0);
  });

  it("calcula cerca de 111 km por grau de latitude", () => {
    const d = distanceInMeters({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 });
    expect(d).toBeGreaterThan(111_000);
    expect(d).toBeLessThan(111_400);
  });

  it("encontra o ponto mais próximo", () => {
    const near = { id: "a", latitude: -9.561, longitude: -35.7845 };
    const far = { id: "b", latitude: -9.6, longitude: -35.7 };
    expect(findNearest(origin, [far, near])?.item.id).toBe("a");
  });

  it("retorna null sem pontos", () => {
    expect(findNearest(origin, [])).toBeNull();
  });

  it("formata metros e quilômetros", () => {
    expect(formatDistance(420.4)).toBe("420 m");
    expect(formatDistance(1530)).toBe("1,5 km");
  });
});

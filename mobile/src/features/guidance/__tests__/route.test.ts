import { distanceInMeters } from "@/shared/geo/geo";
import { formatDuration, remainingSeconds, routeProgress, shouldReroute, straightRoute, type WalkingRoute } from "../domain/route";

// Rota em L: 0 → A (≈ 111 m para o norte) → B (≈ 110 m para o leste).
const O = { latitude: -9.56, longitude: -35.78 };
const A = { latitude: -9.559, longitude: -35.78 };
const B = { latitude: -9.559, longitude: -35.779 };
const route: WalkingRoute = {
  distanceM: 220,
  durationS: 170,
  path: [O, A, B],
  steps: [
    { instruction: "Comece a caminhar", distanceM: 111, at: O },
    { instruction: "Vire à direita", distanceM: 110, at: A },
    { instruction: "Você chegou ao ponto de acolhimento", distanceM: 0, at: B },
  ],
  approximate: false,
};

describe("progresso na rota", () => {
  it("no início, a próxima instrução é a virada e falta a rota inteira", () => {
    const p = routeProgress(route, O);
    expect(p.next?.instruction).toBe("Vire à direita");
    expect(p.toNextM).toBeGreaterThan(105);
    expect(p.remainingM).toBeGreaterThan(215);
    expect(p.offRouteM).toBeLessThan(1);
    expect(p.arrived).toBe(false);
  });
  it("depois da virada, a próxima é a chegada", () => {
    const mid = { latitude: -9.559, longitude: -35.7795 };
    const p = routeProgress(route, mid);
    expect(p.next?.instruction).toBe("Você chegou ao ponto de acolhimento");
    expect(p.remainingM).toBeGreaterThan(50);
    expect(p.remainingM).toBeLessThan(60);
  });
  it("percebe a chegada e quando a pessoa saiu da rota", () => {
    expect(routeProgress(route, B).arrived).toBe(true);
    const longe = { latitude: -9.5595, longitude: -35.7815 };
    const p = routeProgress(route, longe);
    expect(p.offRouteM).toBeGreaterThan(100);
    expect(shouldReroute(p, 0, 30_000)).toBe(true);
    expect(shouldReroute(p, 20_000, 30_000)).toBe(false);
    expect(shouldReroute(routeProgress(route, O), 0, 30_000)).toBe(false);
  });
  it("linha reta e formatação de tempo", () => {
    const s = straightRoute(O, B);
    expect(s.approximate).toBe(true);
    expect(s.distanceM).toBe(Math.round(distanceInMeters(O, B)));
    expect(formatDuration(30)).toBe("1 min");
    expect(formatDuration(600)).toBe("10 min");
    expect(formatDuration(3600)).toBe("1 h");
    expect(formatDuration(5400)).toBe("1 h 30 min");
    expect(remainingSeconds(route, 110)).toBe(85);
    expect(remainingSeconds({ ...route, distanceM: 0 }, 10)).toBe(0);
  });
});

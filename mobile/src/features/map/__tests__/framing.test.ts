import { boundsFor, nextFrameKey } from "../domain/framing";
import { lineToDraw } from "../components/types";

const me = { latitude: -9.56, longitude: -35.78 };
const point = { id: "loja", name: "Loja", activity: null, address: null, hours: null, schedule: null, phone: null, training: null, latitude: -9.55, longitude: -35.77 };

describe("enquadramento do mapa", () => {
  it("calcula o retângulo da pessoa e do ponto", () => {
    expect(boundsFor(me, point)).toEqual({
      ne: { latitude: -9.55, longitude: -35.77 },
      sw: { latitude: -9.56, longitude: -35.78 },
    });
  });
  it("reenquadra uma vez por ponto, sem voltar para a pessoa", () => {
    expect(nextFrameKey(null, null)).toBe("pessoa");
    expect(nextFrameKey("pessoa", null)).toBeNull();
    expect(nextFrameKey("pessoa", "loja")).toBe("ponto:loja");
    expect(nextFrameKey("ponto:loja", "loja")).toBeNull();
    expect(nextFrameKey("ponto:loja", null)).toBeNull();
  });
  it("desenha a rota do modo GPS ou a reta até o ponto", () => {
    const route = [me, { latitude: -9.555, longitude: -35.775 }, point];
    expect(lineToDraw({ me, nearest: point, route })).toEqual(route);
    expect(lineToDraw({ me, nearest: point, route: null })).toEqual([me, point]);
    expect(lineToDraw({ me: null, nearest: point })).toEqual([]);
  });
});

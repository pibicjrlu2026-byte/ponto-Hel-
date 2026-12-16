import { distanceInMeters } from "@/shared/geo/geo";
import { PROXIMITY, roundForPrivacy, searchRadii, shouldRefetch, sortByDistance, widenUntilEnough } from "../domain/proximity";

const at = (latitude: number, longitude: number) => ({ latitude, longitude });

describe("pontos por proximidade (issue #177)", () => {
  it("arredonda a posição em cerca de 100 m antes de enviar", () => {
    const real = at(-9.561234, -35.784567);
    const sent = roundForPrivacy(real);
    expect(sent).toEqual(at(-9.561, -35.785));
    expect(distanceInMeters(real, sent)).toBeLessThan(100);
  });

  it("tenta 10 km e depois o raio do território", () => {
    expect(searchRadii(25)).toEqual([10, 25]);
    expect(searchRadii(8)).toEqual([8]);
    expect(searchRadii(10)).toEqual([10]);
  });

  it("amplia o raio só quando vêm poucos pontos", async () => {
    const few = jest.fn(async (km: number | null) => (km === 10 ? ["a", "b"] : ["a", "b", "c", "d", "e", "f"]));
    await expect(widenUntilEnough(few, [10, 25])).resolves.toHaveLength(6);
    expect(few.mock.calls.map((c) => c[0])).toEqual([10, 25]);

    const enough = jest.fn(async () => ["a", "b", "c", "d", "e"]);
    await expect(widenUntilEnough(enough, [10, 25])).resolves.toHaveLength(PROXIMITY.minResults);
    expect(enough).toHaveBeenCalledTimes(1);

    const none = jest.fn(async () => [] as string[]);
    await expect(widenUntilEnough(none, [10, 25])).resolves.toEqual([]);
  });

  it("busca de novo quando a posição chega ou quando ela anda mais de 500 m", () => {
    const casa = at(-9.56, -35.78);
    expect(shouldRefetch(null, casa)).toBe(true);
    expect(shouldRefetch(casa, null)).toBe(false);
    expect(shouldRefetch(null, null)).toBe(false);
    expect(shouldRefetch(casa, at(-9.563, -35.78))).toBe(false); // ~330 m
    expect(shouldRefetch(casa, at(-9.566, -35.78))).toBe(true); // ~670 m
  });

  it("ordena do mais perto ao mais longe; sem posição, mantém a ordem", () => {
    const longe = { id: "longe", ...at(-9.6, -35.78) };
    const perto = { id: "perto", ...at(-9.561, -35.78) };
    expect(sortByDistance([longe, perto], at(-9.56, -35.78)).map((p) => p.id)).toEqual(["perto", "longe"]);
    expect(sortByDistance([longe, perto], null).map((p) => p.id)).toEqual(["longe", "perto"]);
  });
});

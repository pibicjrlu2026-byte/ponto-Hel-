import { act } from "react";
import { createRoot } from "test-renderer";
import type { Coordinates } from "@/shared/geo/geo";
import type { LocationPermission, LocationProvider } from "../domain/location";
import { useUserLocation, type UserLocationState } from "../hooks/useUserLocation";

jest.mock("../data/expoLocationProvider", () => ({ expoLocationProvider: {} }));

const granted: LocationPermission = { granted: true, canAskAgain: true, undetermined: false };

function fakeProvider(over: Partial<LocationProvider> = {}): LocationProvider & { emit: (c: Coordinates) => void } {
  let listener: ((c: Coordinates) => void) | null = null;
  return {
    permission: jest.fn(async () => granted),
    requestPermission: jest.fn(async () => granted),
    lastKnown: jest.fn(async () => null),
    current: jest.fn(async () => ({ latitude: -9.56, longitude: -35.78 })),
    watch: jest.fn((l) => {
      listener = l;
      return () => (listener = null);
    }),
    restart: jest.fn(async () => undefined),
    emit: (c) => listener?.(c),
    ...over,
  };
}

async function run(provider: LocationProvider, explain = jest.fn(async () => undefined)) {
  const seen: UserLocationState[] = [];
  function Probe() {
    seen.push(useUserLocation(provider, explain).state);
    return null;
  }
  const root = createRoot();
  await act(async () => root.render(<Probe />));
  return { seen, root, explain };
}

describe("localização pela interface LocationProvider (issue #187)", () => {
  it("com permissão usa a posição atual e acompanha as mudanças", async () => {
    const provider = fakeProvider();
    const { seen, root } = await run(provider);
    expect(seen.at(-1)).toEqual({ status: "ready", coords: { latitude: -9.56, longitude: -35.78 } });
    await act(async () => provider.emit({ latitude: -9.57, longitude: -35.79 }));
    expect(seen.at(-1)).toEqual({ status: "ready", coords: { latitude: -9.57, longitude: -35.79 } });
    act(() => root.unmount());
  });

  it("na primeira vez explica antes do pedido do sistema; recusada, diz que foi negada", async () => {
    const denied: LocationPermission = { granted: false, canAskAgain: false, undetermined: false };
    const provider = fakeProvider({
      permission: jest.fn(async () => ({ granted: false, canAskAgain: true, undetermined: true })),
      requestPermission: jest.fn(async () => denied),
    });
    const { seen, root, explain } = await run(provider);
    expect(explain).toHaveBeenCalledTimes(1);
    expect(seen.at(-1)).toEqual({ status: "denied", canAskAgain: false });
    act(() => root.unmount());
  });

  it("sem GPS fica indisponível", async () => {
    const provider = fakeProvider({ current: jest.fn(async () => Promise.reject(new Error("sem gps"))) });
    const { seen, root } = await run(provider);
    expect(seen.at(-1)).toEqual({ status: "unavailable" });
    act(() => root.unmount());
  });
});

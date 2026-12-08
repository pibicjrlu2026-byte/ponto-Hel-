import * as Location from "expo-location";
import { resetLocationForTests, subscribeLocation } from "@/services/location";

const mockRemove = jest.fn();
let mockEmit: ((loc: unknown) => void) | null = null;
jest.mock("expo-location", () => ({
  Accuracy: { High: 4 },
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
  watchPositionAsync: jest.fn(async (_opts: unknown, cb: (loc: unknown) => void) => {
    mockEmit = cb;
    return { remove: mockRemove };
  }),
}));

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  resetLocationForTests();
  jest.clearAllMocks();
  mockEmit = null;
});

describe("GPS único (issue #44)", () => {
  it("várias telas assinando abrem um só watchPositionAsync", async () => {
    const a = jest.fn();
    const b = jest.fn();
    const offA = subscribeLocation(a);
    const offB = subscribeLocation(b);
    await flush();
    expect(Location.watchPositionAsync).toHaveBeenCalledTimes(1);

    mockEmit!({ coords: { latitude: -9.5, longitude: -35.7, accuracy: 5 }, timestamp: 1 });
    expect(a).toHaveBeenCalledWith({ latitude: -9.5, longitude: -35.7, accuracy: 5, timestamp: 1 });
    expect(b).toHaveBeenCalledTimes(1);

    offA();
    expect(mockRemove).not.toHaveBeenCalled();
    offB();
    expect(mockRemove).toHaveBeenCalledTimes(1);
  });

  it("quem chega depois recebe a última posição na hora", async () => {
    const off = subscribeLocation(jest.fn());
    await flush();
    mockEmit!({ coords: { latitude: 1, longitude: 2, accuracy: null }, timestamp: 9 });
    const late = jest.fn();
    const offLate = subscribeLocation(late);
    expect(late).toHaveBeenCalledWith({ latitude: 1, longitude: 2, accuracy: 100, timestamp: 9 });
    off();
    offLate();
  });

  it("sem permissão não liga o GPS", async () => {
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false });
    const off = subscribeLocation(jest.fn());
    await flush();
    expect(Location.watchPositionAsync).not.toHaveBeenCalled();
    off();
  });
});

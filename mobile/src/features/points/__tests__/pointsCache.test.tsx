import { act } from "react";
import { createRoot } from "test-renderer";
import type { KeyValueBackend } from "@/shared/firebase/chunkedStorage";
import { createPointsCacheStore, type PointsCacheStore } from "../data/pointsCacheStore";
import { formatSavedAt, offlineListNotice, parsePointsCache, serializePoints } from "../domain/pointsCache";
import type { SafePoint } from "../domain/types";
import { useSafePoints, type SafePointsState } from "../hooks/useSafePoints";

jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));

const padaria: SafePoint = {
  id: "p1",
  name: "Padaria",
  activity: "padaria",
  address: "Rua A",
  hours: "7h-19h",
  phone: null,
  latitude: -9.6,
  longitude: -35.7,
  training: { version: 2, completedAt: "2026-12-01T12:00:00.000Z", status: "em_dia" },
};

function memoryBackend(): KeyValueBackend & { data: Map<string, string>; writes: string[] } {
  const data = new Map<string, string>();
  const writes: string[] = [];
  return {
    data,
    writes,
    getItemAsync: async (k) => data.get(k) ?? null,
    setItemAsync: async (k, v) => {
      if (v.length > 2048) throw new Error("valor grande demais");
      writes.push(k);
      data.set(k, v);
    },
    deleteItemAsync: async (k) => void data.delete(k),
  };
}

describe("lista de pontos guardada no aparelho (issue #75)", () => {
  it("lê o que gravou e ignora o que não reconhece", () => {
    const raw = serializePoints([padaria, { id: "", name: "sem id" } as unknown as SafePoint]);
    expect(parsePointsCache(raw, "1000")).toEqual({ savedAt: 1000, points: [padaria] });
    expect(parsePointsCache(null, "1000")).toBeNull();
    expect(parsePointsCache(raw, null)).toBeNull();
    expect(parsePointsCache("{quebrado", "1000")).toBeNull();
    expect(parsePointsCache(JSON.stringify({ v: 99, points: [] }), "1000")).toBeNull();
  });

  it("guarda só dados públicos do ponto, sem nada de quem usa o app", () => {
    expect(Object.keys(JSON.parse(serializePoints([padaria])).points[0]).sort()).toEqual(
      ["activity", "address", "hours", "id", "latitude", "longitude", "name", "phone", "training"].sort(),
    );
  });

  it("diz de quando é a lista", () => {
    const now = new Date(2026, 11, 9, 18, 0).getTime();
    expect(formatSavedAt(new Date(2026, 11, 9, 14, 30).getTime(), now)).toBe("hoje às 14:30");
    expect(formatSavedAt(new Date(2026, 11, 8, 9, 5).getTime(), now)).toBe("ontem às 09:05");
    expect(formatSavedAt(new Date(2026, 10, 30, 22, 0).getTime(), now)).toBe("30/11 às 22:00");
    expect(offlineListNotice(new Date(2026, 11, 9, 14, 30).getTime(), now)).toBe("Sem conexão. Lista de pontos de hoje às 14:30.");
  });

  it("regrava a lista só quando ela muda; a hora sempre", async () => {
    const backend = memoryBackend();
    const store = createPointsCacheStore(backend);
    await store.save([padaria], 1000);
    const firstWrites = backend.writes.length;
    await store.save([padaria], 2000);
    expect(backend.writes.slice(firstWrites)).toEqual(["cache.t"]);
    const reopened = createPointsCacheStore(backend);
    await expect(reopened.load()).resolves.toEqual({ savedAt: 2000, points: [padaria] });
    await store.save([{ ...padaria, name: "Padaria Nova" }], 3000);
    expect(backend.writes.length).toBeGreaterThan(firstWrites + 2);
  });
});

function fakeCache(initial: { savedAt: number; points: SafePoint[] } | null): PointsCacheStore & { save: jest.Mock } {
  return { load: jest.fn(async () => initial), save: jest.fn(async () => undefined) };
}

function renderHook(source: () => Promise<SafePoint[]>, cache: PointsCacheStore) {
  const seen: SafePointsState[] = [];
  const now = () => 5000;
  function Probe() {
    seen.push(useSafePoints(source, cache, now).state);
    return null;
  }
  const root = createRoot();
  act(() => root.render(<Probe />));
  return seen;
}

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

describe("useSafePoints sem internet (issue #75)", () => {
  it("com internet usa a lista nova e guarda no aparelho", async () => {
    const cache = fakeCache(null);
    const seen = renderHook(async () => [padaria], cache);
    await flush();
    expect(seen.at(-1)).toEqual({ status: "ready", points: [padaria] });
    expect(cache.save).toHaveBeenCalledWith([padaria], 5000);
  });

  it("sem internet mostra a lista guardada e diz de quando ela é", async () => {
    const cache = fakeCache({ savedAt: 1000, points: [padaria] });
    const seen = renderHook(async () => Promise.reject(new Error("offline")), cache);
    await flush();
    expect(seen.at(-1)).toEqual({ status: "ready", points: [padaria], offlineSince: 1000 });
    expect(cache.save).not.toHaveBeenCalled();
  });

  it("mostra a lista guardada enquanto a nova não chega", async () => {
    let resolve: (p: SafePoint[]) => void = () => undefined;
    const cache = fakeCache({ savedAt: 1000, points: [padaria] });
    const seen = renderHook(() => new Promise<SafePoint[]>((r) => (resolve = r)), cache);
    await flush();
    expect(seen.at(-1)).toEqual({ status: "ready", points: [padaria] });
    const nova = { ...padaria, id: "p2" };
    await act(async () => resolve([nova]));
    await flush();
    expect(seen.at(-1)).toEqual({ status: "ready", points: [nova] });
  });

  it("sem internet e sem lista guardada continua com o erro de antes", async () => {
    const seen = renderHook(async () => Promise.reject(new Error("offline")), fakeCache(null));
    await flush();
    expect(seen.at(-1)).toEqual({ status: "error" });
  });
});

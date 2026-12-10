import { act } from "react";
import { createRoot } from "test-renderer";
import type { KeyValueBackend } from "@/shared/firebase/chunkedStorage";
import type { Coordinates } from "@/shared/geo/geo";
import { createPointsCacheStore } from "../data/pointsCacheStore";
import type { PointsCacheStore, PointsQuery } from "../domain/ports";
import { formatSavedAt, offlineListNotice, parsePointsCache, serializePoints } from "../domain/pointsCache";
import type { SafePoint } from "../domain/types";
import { useSafePoints, type SafePointsState } from "../hooks/useSafePoints";

jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));

const padaria: SafePoint = {
  id: "p1",
  name: "Padaria",
  activity: "padaria",
  address: "Rua A",
  hours: "7h-19h", schedule: null,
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

  it("guarda e lê o horário estruturado (issue #179)", () => {
    const schedule = [{ days: [6], open: "08:00", close: "12:00" }];
    expect(parsePointsCache(serializePoints([{ ...padaria, schedule }]), "1000")?.points[0]?.schedule).toEqual(schedule);
    expect(parsePointsCache(serializePoints([{ ...padaria, schedule: "x" } as unknown as SafePoint]), "1000")?.points[0]?.schedule).toBeNull();
  });

  it("guarda só dados públicos do ponto, sem nada de quem usa o app", () => {
    expect(Object.keys(JSON.parse(serializePoints([padaria])).points[0]).sort()).toEqual(
      ["activity", "address", "hours", "id", "latitude", "longitude", "name", "phone", "schedule", "training"].sort(),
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

function renderHook(source: (q?: PointsQuery) => Promise<SafePoint[]>, cache: PointsCacheStore, near: Coordinates | null = null) {
  const seen: SafePointsState[] = [];
  const now = () => 5000;
  function Probe({ at }: { at: Coordinates | null }) {
    seen.push(useSafePoints(at, source, cache, now).state);
    return null;
  }
  const root = createRoot();
  act(() => root.render(<Probe at={near} />));
  const moveTo = (at: Coordinates | null) => act(() => root.render(<Probe at={at} />));
  return Object.assign(seen, { moveTo });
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

  it("lista guardada vazia não aparece como 'não há pontos' enquanto a busca está a caminho", async () => {
    const seen = renderHook(() => new Promise<SafePoint[]>(() => undefined), fakeCache({ savedAt: 1000, points: [] }));
    await flush();
    expect(seen.at(-1)).toEqual({ status: "loading" });
  });

  it("sem internet e sem lista guardada continua com o erro de antes", async () => {
    const seen = renderHook(async () => Promise.reject(new Error("offline")), fakeCache(null));
    await flush();
    expect(seen.at(-1)).toEqual({ status: "error" });
  });
});

describe("useSafePoints por proximidade (issue #177)", () => {
  const casa = { latitude: -9.56, longitude: -35.78 };
  // ~110 m por milésimo de grau de latitude.
  const ali = { latitude: -9.5620, longitude: -35.78 };
  const longe = { latitude: -9.5700, longitude: -35.78 };

  it("busca em volta dela e só de novo quando ela anda mais de 500 m", async () => {
    const source = jest.fn(async (_q?: PointsQuery) => [padaria]);
    const seen = renderHook(source, fakeCache(null), casa);
    await flush();
    expect(source).toHaveBeenCalledTimes(1);
    expect(source).toHaveBeenLastCalledWith({ near: casa });
    seen.moveTo(ali);
    await flush();
    expect(source).toHaveBeenCalledTimes(1);
    seen.moveTo(null);
    await flush();
    expect(source).toHaveBeenCalledTimes(1);
    seen.moveTo(longe);
    await flush();
    expect(source).toHaveBeenCalledTimes(2);
    expect(source).toHaveBeenLastCalledWith({ near: longe });
  });

  it("sem localização busca a lista do território e, quando ela chega, busca em volta dela", async () => {
    const source = jest.fn(async (_q?: PointsQuery) => [padaria]);
    const seen = renderHook(source, fakeCache(null));
    await flush();
    expect(source).toHaveBeenLastCalledWith({ near: null });
    seen.moveTo(casa);
    await flush();
    expect(source).toHaveBeenLastCalledWith({ near: casa });
    expect(seen.at(-1)).toEqual({ status: "ready", points: [padaria] });
  });

  it("uma resposta atrasada da busca anterior não apaga a nova", async () => {
    const resolvers: ((p: SafePoint[]) => void)[] = [];
    const source = jest.fn(() => new Promise<SafePoint[]>((r) => resolvers.push(r)));
    const seen = renderHook(source, fakeCache(null), casa);
    await flush();
    seen.moveTo(longe);
    await flush();
    const nova = { ...padaria, id: "nova" };
    await act(async () => resolvers[1]!([nova]));
    await act(async () => resolvers[0]!([padaria]));
    await flush();
    expect(seen.at(-1)).toEqual({ status: "ready", points: [nova] });
  });
});

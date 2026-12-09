import type { KeyValueBackend } from "@/shared/firebase/chunkedStorage";
import { createPendingHelpStore } from "../data/pendingHelpStore";
import {
  freshestFix,
  isPendingExpired,
  leftTheQueue,
  newPendingHelp,
  parsePendingHelp,
  pendingMessage,
  PENDING_MAX_MINUTES,
  serializePendingHelp,
  type PendingHelp,
} from "../domain/pendingHelp";
import { createPendingHelp, HelpPendingError, type PendingHelpDeps } from "../useCases/pendingHelp";
import { RETRY_MS, startPendingHelpSync } from "../useCases/pendingHelpSync";
import type { HelpResult } from "../useCases/requestHelp";

const MIN = 60_000;
const coords = { latitude: -9.56, longitude: -35.78 };
const pending: PendingHelp = { key: "pedido-uuid-0001", uid: "ana", coords, recordedAt: 1_000, pointId: "loja", role: "nearest" };

function memoryBackend(): KeyValueBackend & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItemAsync: async (k) => data.get(k) ?? null,
    setItemAsync: async (k, v) => void data.set(k, v),
    deleteItemAsync: async (k) => void data.delete(k),
  };
}

describe("pedido guardado: o que fica no aparelho (issue #75)", () => {
  it("guarda só o necessário para reenviar: sem nome e sem histórico", () => {
    const p = newPendingHelp({ uid: "ana", coords, pointId: "loja", role: "chosen" }, "pedido-uuid-0001", 1_000);
    const raw = serializePendingHelp(p);
    expect(Object.keys(JSON.parse(raw)).sort()).toEqual(["coords", "key", "pointId", "recordedAt", "role", "uid", "v"]);
    expect(raw).not.toMatch(/Ana/);
    expect(parsePendingHelp(raw)).toEqual(p);
  });
  it("ponto escolhido ou destino só valem com ponto", () => {
    expect(newPendingHelp({ uid: "ana", coords: null, pointId: null, role: "destination" }, "pedido-uuid-0001", 0).role).toBe("nearest");
    expect(parsePendingHelp(serializePendingHelp({ ...pending, role: "destination" }))?.role).toBe("destination");
    expect(parsePendingHelp(JSON.stringify({ v: 1, key: "pedido-uuid-0001", uid: "ana", recordedAt: 1, pointId: "loja", role: "outro" }))?.role).toBe("nearest");
  });
  it("descarta o que estiver estragado", () => {
    expect(parsePendingHelp(null)).toBeNull();
    expect(parsePendingHelp("{")).toBeNull();
    expect(parsePendingHelp(JSON.stringify({ v: 1, key: "curta", uid: "ana", recordedAt: 1 }))).toBeNull();
    expect(parsePendingHelp(JSON.stringify({ v: 1, key: "pedido-uuid-0001", uid: "", recordedAt: 1 }))).toBeNull();
    expect(parsePendingHelp(JSON.stringify({ v: 1, key: "pedido-uuid-0001", uid: "ana", recordedAt: 1, coords: { latitude: "x" } }))).toEqual({
      key: "pedido-uuid-0001",
      uid: "ana",
      coords: null,
      recordedAt: 1,
      pointId: null,
      role: "nearest",
    });
  });
  it("vence depois do prazo", () => {
    expect(isPendingExpired(pending, 1_000 + PENDING_MAX_MINUTES * MIN - 1)).toBe(false);
    expect(isPendingExpired(pending, 1_000 + PENDING_MAX_MINUTES * MIN)).toBe(true);
  });
  it("reenvia com a posição mais nova do GPS, se houver", () => {
    expect(freshestFix(pending, null)).toEqual({ coords, recordedAt: 1_000 });
    expect(freshestFix(pending, { latitude: 1, longitude: 2, timestamp: 500 })).toEqual({ coords, recordedAt: 1_000 });
    expect(freshestFix(pending, { latitude: 1, longitude: 2, timestamp: 2_000 })).toEqual({ coords: { latitude: 1, longitude: 2 }, recordedAt: 2_000 });
  });
  it("sai da fila quando alguém foi avisado ou não havia ninguém", () => {
    expect(leftTheQueue({ sent: 1, failed: 1 })).toBe(true);
    expect(leftTheQueue({ sent: 0, failed: 0 })).toBe(true);
    expect(leftTheQueue({ sent: 0, failed: 2 })).toBe(false);
  });
  it("o cartão diz que o alerta ainda não saiu e oferece o 190", () => {
    expect(pendingMessage(pending)).toContain("190");
    expect(pendingMessage(pending)).toMatch(/sai sozinho quando a internet voltar/);
  });
});

describe("armazenamento do pedido guardado", () => {
  it("grava, lê depois de reabrir e apaga", async () => {
    const backend = memoryBackend();
    const store = createPendingHelpStore(backend);
    await store.save(pending);
    const reopened = createPendingHelpStore(backend);
    expect(reopened.get()).toBeNull();
    await expect(reopened.load()).resolves.toEqual(pending);
    await reopened.clear();
    expect(backend.data.size).toBe(0);
    await expect(createPendingHelpStore(backend).load()).resolves.toBeNull();
  });
  it("não apaga um pedido mais novo e não ressuscita o apagado", async () => {
    const backend = memoryBackend();
    await createPendingHelpStore(backend).save(pending);
    const store = createPendingHelpStore(backend);
    const loading = store.load();
    await store.clear();
    await expect(loading).resolves.toBeNull();
    await store.save({ ...pending, key: "pedido-uuid-0002" });
    await store.clear("pedido-uuid-0001");
    expect(store.get()?.key).toBe("pedido-uuid-0002");
  });
  it("avisa quem observa", async () => {
    const store = createPendingHelpStore(memoryBackend());
    const listener = jest.fn();
    store.subscribe(listener);
    await store.save(pending);
    await store.clear();
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

const delivered = (over: Partial<HelpResult> = {}): HelpResult => ({ sent: 2, failed: 0, via: "servidor", pointId: "loja", key: "pedido-uuid-0001", ...over });

function setup(over: Partial<PendingHelpDeps> = {}) {
  const store = createPendingHelpStore(memoryBackend());
  let clock = 1_000;
  const deps: PendingHelpDeps = {
    store,
    requestHelp: jest.fn(async () => delivered()),
    newKey: jest.fn(() => "pedido-uuid-0001"),
    now: () => clock,
    currentUid: () => "ana",
    senderName: async () => "Ana",
    latestPosition: () => null,
    onDelivered: jest.fn(),
    ...over,
  };
  return { store, deps, queue: createPendingHelp(deps), tick: (ms: number) => (clock += ms) };
}

const req = { uid: "ana", name: "Ana", coords, pointId: "loja", role: "nearest" as const };

describe("fila do pedido de ajuda (issue #75)", () => {
  it("com internet envia e não deixa nada guardado", async () => {
    const { store, deps, queue } = setup();
    await expect(queue.send(req)).resolves.toEqual(delivered());
    expect(deps.requestHelp).toHaveBeenCalledWith(expect.objectContaining({ key: "pedido-uuid-0001", recordedAt: 1_000 }));
    expect(store.get()).toBeNull();
  });

  it("sem internet guarda o pedido e avisa que ele ainda não saiu", async () => {
    const { store, queue } = setup({ requestHelp: jest.fn(async () => Promise.reject(new Error("offline"))) });
    await expect(queue.send(req)).rejects.toBeInstanceOf(HelpPendingError);
    expect(store.get()).toEqual(pending);
  });

  it("tudo falhou no envio direto: continua guardado", async () => {
    const { store, queue } = setup({ requestHelp: jest.fn(async () => delivered({ sent: 0, failed: 2, via: "direto" })) });
    await expect(queue.send(req)).rejects.toBeInstanceOf(HelpPendingError);
    expect(store.get()).not.toBeNull();
  });

  it("um segundo toque sem internet reaproveita a chave: não vira dois alertas", async () => {
    const newKey = jest.fn().mockReturnValueOnce("pedido-uuid-0001").mockReturnValueOnce("pedido-uuid-0002");
    const requestHelp = jest.fn(async () => Promise.reject(new Error("offline")));
    const { queue, tick } = setup({ newKey, requestHelp });
    await expect(queue.send(req)).rejects.toThrow();
    tick(MIN);
    await expect(queue.send({ ...req, pointId: "farmacia" })).rejects.toThrow();
    expect(requestHelp.mock.calls.map((c) => (c as unknown as [{ key: string }])[0].key)).toEqual(["pedido-uuid-0001", "pedido-uuid-0001"]);
  });

  it("a rede voltou: reenvia com a MESMA chave, o mesmo ponto e a posição mais nova", async () => {
    const requestHelp = jest.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(delivered({ sent: 1, repeated: 1 } as Partial<HelpResult>));
    const { store, deps, queue } = setup({ requestHelp, latestPosition: () => ({ latitude: -9.5, longitude: -35.7, timestamp: 5_000 }) });
    await expect(queue.send({ ...req, role: "chosen" })).rejects.toThrow();
    await expect(queue.flush()).resolves.toBe("delivered");
    expect(requestHelp).toHaveBeenLastCalledWith({
      uid: "ana",
      name: "Ana",
      coords: { latitude: -9.5, longitude: -35.7 },
      recordedAt: 5_000,
      pointId: "loja",
      role: "chosen",
      key: "pedido-uuid-0001",
    });
    expect(store.get()).toBeNull();
    expect(deps.onDelivered).toHaveBeenCalledWith(expect.objectContaining({ sent: 1 }), expect.objectContaining({ key: "pedido-uuid-0001" }));
  });

  it("ainda sem rede: continua guardado", async () => {
    const { store, queue } = setup({ requestHelp: jest.fn(async () => Promise.reject(new Error("offline"))) });
    await store.save(pending);
    await expect(queue.flush()).resolves.toBe("pending");
    expect(store.get()).toEqual(pending);
  });

  it("espera o login voltar e o perfil guardado para reenviar", async () => {
    const a = setup({ currentUid: () => null });
    await a.store.save(pending);
    await expect(a.queue.flush()).resolves.toBe("waiting");
    const b = setup({ senderName: async () => null });
    await b.store.save(pending);
    await expect(b.queue.flush()).resolves.toBe("waiting");
    expect(b.deps.requestHelp).not.toHaveBeenCalled();
  });

  it("outra conta no celular: o pedido é apagado sem sair", async () => {
    const { store, deps, queue } = setup({ currentUid: () => "bia" });
    await store.save(pending);
    await expect(queue.flush()).resolves.toBe("discarded");
    expect(store.get()).toBeNull();
    expect(deps.requestHelp).not.toHaveBeenCalled();
  });

  it("pedido velho demais é descartado", async () => {
    const { store, deps, queue, tick } = setup();
    await store.save(pending);
    tick(PENDING_MAX_MINUTES * MIN);
    await expect(queue.flush()).resolves.toBe("expired");
    expect(store.get()).toBeNull();
    expect(deps.requestHelp).not.toHaveBeenCalled();
  });

  it("nada guardado: nada a fazer; tentativa em curso: não repete", async () => {
    let release: (r: HelpResult) => void = () => undefined;
    const { store, queue } = setup({ requestHelp: jest.fn(() => new Promise<HelpResult>((r) => (release = r))) });
    await expect(queue.flush()).resolves.toBe("none");
    await store.save(pending);
    const first = queue.flush();
    await expect(queue.flush()).resolves.toBe("busy");
    await new Promise((r) => setTimeout(r, 0));
    release(delivered());
    await expect(first).resolves.toBe("delivered");
  });

  it("cancelar apaga o pedido e devolve a chave para encerrar o que tiver chegado", async () => {
    const { store, queue } = setup();
    await store.save(pending);
    await expect(queue.discard()).resolves.toEqual(pending);
    expect(store.get()).toBeNull();
  });
});

describe("reenvio automático", () => {
  function syncSetup() {
    const store = createPendingHelpStore(memoryBackend());
    const flush = jest.fn(async () => "pending");
    let foreground: () => void = () => undefined;
    const timers = new Map<number, () => void>();
    let next = 1;
    const stop = startPendingHelpSync({
      flush,
      store,
      onForeground: (l) => {
        foreground = l;
        return () => (foreground = () => undefined);
      },
      setInterval: (fn, ms) => {
        expect(ms).toBe(RETRY_MS);
        timers.set(next, fn);
        return next++;
      },
      clearInterval: (id) => void timers.delete(id as number),
    });
    return { store, flush, timers, stop, foreground: () => foreground() };
  }
  const settle = () => new Promise((r) => setTimeout(r, 0));

  it("tenta ao abrir, ao voltar para o app e de tempos em tempos só enquanto há pedido", async () => {
    const { store, flush, timers, stop, foreground } = syncSetup();
    await settle();
    expect(flush).toHaveBeenCalledTimes(1);
    expect(timers.size).toBe(0);
    await store.save(pending);
    expect(timers.size).toBe(1);
    [...timers.values()][0]!();
    foreground();
    expect(flush).toHaveBeenCalledTimes(3);
    await store.clear();
    expect(timers.size).toBe(0);
    stop();
    foreground();
    expect(flush).toHaveBeenCalledTimes(3);
  });
});

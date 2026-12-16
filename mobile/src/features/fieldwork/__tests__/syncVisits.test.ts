import type { VisitQueue } from "../data/visitQueue";
import type { QueuedVisit } from "../domain/visit";
import { syncVisits, type VisitSender } from "../useCases/syncVisits";

function memoryQueue(ids: string[]): VisitQueue & { ids: () => string[] } {
  let items = ids.map((id) => ({ id }) as QueuedVisit);
  return {
    ids: () => items.map((v) => v.id),
    list: async () => items,
    add: async (v) => void (items = [...items, v]),
    remove: async (id) => void (items = items.filter((v) => v.id !== id)),
  };
}

const sender = (over: Partial<VisitSender> = {}): VisitSender => ({ create: jest.fn(async () => undefined), exists: jest.fn(async () => false), ...over });

describe("envio da fila", () => {
  it("envia tudo e esvazia a fila", async () => {
    const queue = memoryQueue(["a", "b"]);
    expect(await syncVisits(queue, sender())).toMatchObject({ sent: 2, pending: 0 });
    expect(queue.ids()).toEqual([]);
  });

  it("sem rede, para na primeira falha e mantém o resto", async () => {
    const queue = memoryQueue(["a", "b", "c"]);
    const create = jest.fn(async (v: QueuedVisit) => {
      if (v.id === "b") throw new Error("offline");
    });
    expect(await syncVisits(queue, sender({ create, exists: async () => { throw new Error("offline"); } }))).toMatchObject({ sent: 1, pending: 2 });
    expect(queue.ids()).toEqual(["b", "c"]);
  });

  it("registro que já chegou antes sai da fila sem duplicar", async () => {
    const queue = memoryQueue(["a"]);
    const s = sender({ create: async () => { throw new Error("permission-denied"); }, exists: async () => true });
    expect(await syncVisits(queue, s)).toMatchObject({ sent: 1, pending: 0 });
  });

  it("gravação que não responde conta como sem rede", async () => {
    const queue = memoryQueue(["a"]);
    const s = sender({ create: () => new Promise(() => undefined) });
    expect(await syncVisits(queue, s, 10)).toMatchObject({ sent: 0, pending: 1 });
  });
});

import type { KeyValueBackend } from "@/shared/firebase/chunkedStorage";
import { createVisitQueue } from "../data/visitQueue";
import type { QueuedVisit } from "../domain/visit";

jest.mock("expo-secure-store", () => ({}));

function memoryBackend(): KeyValueBackend {
  const data = new Map<string, string>();
  return {
    getItemAsync: async (k) => data.get(k) ?? null,
    setItemAsync: async (k, v) => {
      if (v.length > 2048) throw new Error("valor grande demais");
      data.set(k, v);
    },
    deleteItemAsync: async (k) => void data.delete(k),
  };
}

const visit = (id: string): QueuedVisit => ({
  id,
  data: {
    createdBy: "ana",
    createdByName: "Ana",
    lat: -9.6,
    lng: -35.7,
    shopType: "padaria",
    hours: "comercial",
    staff: "1",
    womenOnStaff: "nao_sei",
    adhesion: 3,
    notes: "x".repeat(500),
    visitedAtMs: 1,
  },
});

describe("fila de visitas no aparelho", () => {
  it("guarda várias visitas grandes e remove por ID", async () => {
    const queue = createVisitQueue("ana", memoryBackend());
    await queue.add(visit("a"));
    await queue.add(visit("b"));
    await queue.add(visit("c"));
    await queue.add(visit("b")); // mesma visita não duplica
    expect((await queue.list()).map((v) => v.id)).toEqual(["a", "c", "b"]);
    await queue.remove("a");
    expect((await queue.list()).map((v) => v.id)).toEqual(["c", "b"]);
  });

  it("cada conta tem a própria fila", async () => {
    const backend = memoryBackend();
    await createVisitQueue("ana", backend).add(visit("a"));
    expect(await createVisitQueue("bia", backend).list()).toEqual([]);
  });

  it("conteúdo corrompido vira fila vazia", async () => {
    const backend = memoryBackend();
    await backend.setItemAsync("fieldwork.queue.ana.n", "1");
    await backend.setItemAsync("fieldwork.queue.ana.0", "{quebrado");
    expect(await createVisitQueue("ana", backend).list()).toEqual([]);
  });
});

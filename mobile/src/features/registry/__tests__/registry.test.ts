import { ApiError } from "@/shared/api/client";
import { createLocalQueue } from "@/features/fieldwork/data/visitQueue";
import { syncRegistrations } from "../data/registrationQueue";
import { editRows, emptyRegistration, fromRegistration, parseCoordinates, statusOf, registrationProblem, registrationSummary, toRegistration, type QueuedRegistration, type RegistrationForm, type RegistryItem } from "../domain/registry";

jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));
jest.mock("@/features/fieldwork/data/fieldworkRepository", () => ({ firestoreFieldworkRepository: {} }));

const filled = (over: Partial<RegistrationForm> = {}): RegistrationForm => ({
  ...emptyRegistration("Maceió", "AL"),
  name: "Padaria Sol", shopType: "padaria", schedule: [{ days: [1, 2, 3, 4, 5], open: "08:00", close: "18:00" }], staff: "2a5", womenOnStaff: "sim", adhesion: 4,
  street: "Rua A", number: "10", district: "Centro", ...over,
});

describe("cadastro único de ponto de acolhimento", () => {
  it("aponta o primeiro problema na ordem dos campos", () => {
    expect(registrationProblem(emptyRegistration("Maceió", "AL"))).toMatch(/nome do ponto/);
    expect(registrationProblem(filled({ postalCode: "123" }))).toMatch(/CEP/);
    expect(registrationProblem(filled({ cnpj: "11.222.333/0001-80" }))).toMatch(/CNPJ/);
    expect(registrationProblem(filled({ adhesion: null }))).toMatch(/adesão/);
    expect(registrationProblem(filled({ notes: "CPF 529.982.247-25" }))).toMatch(/Não anote CPF/);
    expect(registrationProblem(filled())).toBeNull();
  });

  it("sem GPS usa o endereço; recusado volta igual para o formulário", () => {
    const r = toRegistration("r1", filled({ email: " Sol@X.com " }), null, 1);
    expect(r).toMatchObject({ id: "r1", coordinates: null, email: "sol@x.com", address: { city: "Maceió", state: "AL" } });
    expect(registrationProblem(fromRegistration(r))).toBeNull();
  });

  it("o resumo mostra só o que foi preenchido", () => {
    const labels = registrationSummary(filled(), null, null).map((r) => r.label);
    expect(labels).toContain("Potencial de adesão");
    expect(labels).not.toContain("CNPJ");
  });
});

describe("fila de cadastros", () => {
  const memory = () => {
    const m = new Map<string, string>();
    return { getItemAsync: async (k: string) => m.get(k) ?? null, setItemAsync: async (k: string, v: string) => void m.set(k, v), deleteItemAsync: async (k: string) => void m.delete(k) };
  };
  const setup = async () => {
    const queue = createLocalQueue<QueuedRegistration>("t", memory());
    for (const id of ["a", "b", "c"]) await queue.add(toRegistration(id, filled(), null, 1));
    return queue;
  };

  it("recusado fica marcado, não trava os seguintes e não é reenviado sozinho", async () => {
    const queue = await setup();
    const send = jest.fn(async (r: { id: string }) => {
      if (r.id === "a") throw new ApiError(409, "Este CNPJ já tem cadastro");
    });
    expect(await syncRegistrations(queue, send)).toMatchObject({ sent: 2, left: [{ id: "a", problem: "Este CNPJ já tem cadastro" }] });
    await syncRegistrations(queue, send);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("sem rede para e guarda tudo", async () => {
    const queue = await setup();
    const send = jest.fn(async () => {
      throw new TypeError("Network request failed");
    });
    const result = await syncRegistrations(queue, send);
    expect(send).toHaveBeenCalledTimes(1);
    expect(result.left.map((i) => [i.id, i.problem])).toEqual([["a", undefined], ["b", undefined], ["c", undefined]]);
  });

  it("aprovado sem formação não é apresentado como ativo", () => {
    expect(statusOf({ status: "liberado", onMap: true, resubmitted: false }).text).toBe("Ativo no mapa");
    expect(statusOf({ status: "liberado", onMap: false, resubmitted: false })).toEqual({ text: "Aprovado, falta a formação", tone: "warning" });
    expect(statusOf({ status: "pending", onMap: false, resubmitted: true }).text).toBe("Corrigido, analisar de novo");
  });
  it("posição do ponto: aceita vírgula e recusa meia coordenada", () => {
    expect(parseCoordinates("-9,65", " -35.7 ")).toEqual({ lat: -9.65, lng: -35.7 });
    expect([parseCoordinates("-9.65", ""), parseCoordinates("abc", "1"), parseCoordinates("91", "0")]).toEqual([null, null, null]);
  });
  it("edição de ponto aprovado: mostra só o que muda, antes e depois", () => {
    const item = { name: "Padaria", address: "Rua A", hours: "Seg 8h às 18h", coordinates: { lat: -9.5, lng: -35.7 }, contact: null } as unknown as RegistryItem;
    const edit = { requestedAt: 1, changes: { address: "Rua B", lat: -9.6, lng: -35.7, phone: "(82) 3333-4444" } };
    expect(statusOf({ status: "liberado", onMap: true, resubmitted: false, edit }).text).toBe("Edição para revisar");
    expect(editRows(item, edit)).toEqual([
      { label: "Endereço", before: "Rua A", after: "Rua B" },
      { label: "Posição no mapa", before: "-9.50000, -35.70000", after: "-9.60000, -35.70000" },
      { label: "Telefone", before: "não informado", after: "(82) 3333-4444" },
    ]);
  });
});

import { ApiError } from "@/shared/api/client";
import { createLocalQueue } from "@/features/fieldwork/data/visitQueue";
import { syncRegistrations } from "../data/registrationQueue";
import { emptyRegistration, fromRegistration, registrationProblem, registrationSummary, toRegistration, type QueuedRegistration, type RegistrationForm } from "../domain/registry";

jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));
jest.mock("@/features/fieldwork/data/fieldworkRepository", () => ({ firestoreFieldworkRepository: {} }));

const filled = (over: Partial<RegistrationForm> = {}): RegistrationForm => ({
  ...emptyRegistration("Maceió", "AL"),
  name: "Padaria Sol", shopType: "padaria", hours: "comercial", staff: "2a5", womenOnStaff: "sim", adhesion: 4,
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
});

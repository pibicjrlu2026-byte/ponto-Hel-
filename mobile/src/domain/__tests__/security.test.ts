import { createHash } from "node:crypto";
import { press, initialCalc, type CalcState } from "@/domain/calculator";
import { createChunkedStorage, sanitizeKey, type KeyValueBackend } from "@/data/chunkedStorage";
import { randomInviteCode } from "@/domain/invite";
import { derivePinHash, lockoutMs, safeEqual } from "@/domain/pin";
import { formatCpf, isValidCnpj, isValidCpf, passwordProblem, pinProblem } from "@/domain/validation";
import { loginIdFromCpf } from "@/domain/cpfLogin";

const sha256 = async (s: string) => createHash("sha256").update(s).digest("hex");

function memoryBackend(): KeyValueBackend & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItemAsync: async (k) => data.get(k) ?? null,
    setItemAsync: async (k, v) => {
      if (!/^[A-Za-z0-9._-]+$/.test(k)) throw new Error(`chave inválida: ${k}`);
      if (v.length > 2048) throw new Error("valor grande demais");
      data.set(k, v);
    },
    deleteItemAsync: async (k) => void data.delete(k),
  };
}

describe("armazenamento seguro em partes", () => {
  it("guarda e lê valores grandes com chaves do Firebase", async () => {
    const backend = memoryBackend();
    const storage = createChunkedStorage(backend);
    const key = "firebase:authUser:AIza:[DEFAULT]";
    const value = "x".repeat(5000);
    await storage.setItem(key, value);
    expect(await storage.getItem(key)).toBe(value);
    expect([...backend.data.keys()].every((k) => /^[A-Za-z0-9._-]+$/.test(k))).toBe(true);
  });

  it("remove todas as partes", async () => {
    const backend = memoryBackend();
    const storage = createChunkedStorage(backend);
    await storage.setItem("k", "y".repeat(4000));
    await storage.removeItem("k");
    expect(backend.data.size).toBe(0);
    expect(await storage.getItem("k")).toBeNull();
  });

  it("sobrescreve sem deixar partes antigas", async () => {
    const backend = memoryBackend();
    const storage = createChunkedStorage(backend);
    await storage.setItem("k", "a".repeat(4000));
    await storage.setItem("k", "b");
    expect(await storage.getItem("k")).toBe("b");
    expect(backend.data.size).toBe(2);
  });

  it("limpa caracteres inválidos da chave", () => {
    expect(sanitizeKey("a:b[c]")).toBe("a_b_c_");
  });
});

describe("PIN do disfarce", () => {
  it("gera hash diferente para sais diferentes e nunca contém o PIN", async () => {
    const a = await derivePinHash("4821", "sal-1", sha256, 50);
    const b = await derivePinHash("4821", "sal-2", sha256, 50);
    expect(a).not.toBe(b);
    expect(a).not.toContain("4821");
    expect(await derivePinHash("4821", "sal-1", sha256, 50)).toBe(a);
  });

  it("compara em tempo constante", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });

  it("bloqueia depois de 5 erros e dobra a espera", () => {
    expect(lockoutMs(4)).toBe(0);
    expect(lockoutMs(5)).toBe(30_000);
    expect(lockoutMs(10)).toBe(60_000);
  });

  it("recusa PINs fracos", () => {
    expect(pinProblem("12")).not.toBeNull();
    expect(pinProblem("1111")).not.toBeNull();
    expect(pinProblem("1234")).not.toBeNull();
    expect(pinProblem("4321")).not.toBeNull();
    expect(pinProblem("12,4")).not.toBeNull();
    expect(pinProblem("4821")).toBeNull();
  });
});

describe("calculadora do disfarce", () => {
  const run = (keys: string[]) => keys.reduce<CalcState>((s, k) => press(s, k), initialCalc);

  it("faz contas de verdade", () => {
    expect(run(["1", "2", "+", "3", "="]).display).toBe("15");
    expect(run(["7", "÷", "2", "="]).display).toBe("3,5");
    expect(run(["5", "÷", "0", "="]).display).toBe("Erro");
  });

  it("acumula os dígitos digitados para conferir o PIN", () => {
    expect(run(["4", "8", "2", "1"]).typed).toBe("4821");
    expect(run(["4", "8", "+", "2", "1"]).typed).toBe("4821");
    expect(run(["4", "8", "C", "2", "1"]).typed).toBe("21");
  });
});

describe("validações", () => {
  it("valida CNPJ", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11.222.333/0001-82")).toBe(false);
    expect(isValidCnpj("00000000000000")).toBe(false);
  });

  it("valida CPF pelos dígitos verificadores", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf("529.982.247-24")).toBe(false);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
    expect(isValidCpf("")).toBe(false);
  });

  it("aplica a máscara de CPF enquanto digita", () => {
    expect(formatCpf("529")).toBe("529");
    expect(formatCpf("5299")).toBe("529.9");
    expect(formatCpf("5299822")).toBe("529.982.2");
    expect(formatCpf("52998224725")).toBe("529.982.247-25");
    expect(formatCpf("529.982.247-25999")).toBe("529.982.247-25");
  });

  it("deriva o login do CPF sem expor o número", async () => {
    const sha = async (t: string) => createHash("sha256").update(t).digest("hex");
    const a = await loginIdFromCpf("529.982.247-25", sha);
    expect(a).toBe(await loginIdFromCpf("52998224725", sha));
    expect(a).toMatch(/^[0-9a-f]{40}@cpf\.pontohelo\.invalid$/);
    expect(a).not.toContain("52998224725");
    await expect(loginIdFromCpf("111.111.111-11", sha)).rejects.toThrow();
  });

  it("valida senha", () => {
    expect(passwordProblem("curta1")).not.toBeNull();
    expect(passwordProblem("somenteletras")).not.toBeNull();
    expect(passwordProblem("senhaboa123")).toBeNull();
  });

  it("gera código de convite no formato aceito pelas regras", () => {
    const code = randomInviteCode(new Uint8Array([0, 1, 2, 31, 32, 63, 200, 255]));
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
  });
});

import { createChunkedStorage, sanitizeKey, type KeyValueBackend } from "../chunkedStorage";

const SECURE_STORE_LIMIT = 2048;

function memoryBackend(): KeyValueBackend & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItemAsync: async (k) => data.get(k) ?? null,
    setItemAsync: async (k, v) => {
      if (!/^[A-Za-z0-9._-]+$/.test(k)) throw new Error(`chave inválida: ${k}`);
      if (v.length > SECURE_STORE_LIMIT) throw new Error("valor grande demais");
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

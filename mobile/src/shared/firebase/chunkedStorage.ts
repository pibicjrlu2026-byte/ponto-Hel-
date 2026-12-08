/** Armazenamento chave-valor assíncrono mínimo (como o expo-secure-store). */
export type KeyValueBackend = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

/** Abaixo do limite de ~2 KB por valor do SecureStore. */
const CHUNK_SIZE = 1800;

/** O SecureStore só aceita letras, números, ".", "-" e "_" nas chaves. */
export function sanitizeKey(key: string): string {
  return key.replace(/[^A-Za-z0-9._-]/g, "_");
}

/**
 * Adapta um backend com limite de tamanho para guardar valores grandes,
 * dividindo-os em partes. Interface compatível com a persistência do Firebase Auth.
 */
export function createChunkedStorage(backend: KeyValueBackend) {
  const countKey = (k: string) => `${sanitizeKey(k)}.n`;
  const partKey = (k: string, i: number) => `${sanitizeKey(k)}.${i}`;

  async function removeItem(key: string): Promise<void> {
    const n = Number((await backend.getItemAsync(countKey(key))) ?? 0);
    for (let i = 0; i < n; i++) await backend.deleteItemAsync(partKey(key, i));
    await backend.deleteItemAsync(countKey(key));
  }

  return {
    async getItem(key: string): Promise<string | null> {
      const raw = await backend.getItemAsync(countKey(key));
      if (raw === null) return null;
      const parts: string[] = [];
      for (let i = 0; i < Number(raw); i++) {
        const part = await backend.getItemAsync(partKey(key, i));
        if (part === null) return null;
        parts.push(part);
      }
      return parts.join("");
    },
    async setItem(key: string, value: string): Promise<void> {
      await removeItem(key);
      const n = Math.max(1, Math.ceil(value.length / CHUNK_SIZE));
      for (let i = 0; i < n; i++) {
        await backend.setItemAsync(partKey(key, i), value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
      }
      await backend.setItemAsync(countKey(key), String(n));
    },
    removeItem,
  };
}

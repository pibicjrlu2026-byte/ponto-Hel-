/** Mesma chave da página inicial (backend/public/consent.js): quem já leu lá não vê de novo no app. */
const KEY = "ph.privacidade.v1";

type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const store = (): Store | null => {
  try {
    return (globalThis as { localStorage?: Store }).localStorage ?? null;
  } catch {
    return null;
  }
};

export const storageNotice = {
  seen(): boolean {
    try {
      return store()?.getItem(KEY) != null;
    } catch {
      return false;
    }
  },
  accept(): void {
    try {
      store()?.setItem(KEY, new Date().toISOString());
    } catch {
      // Navegação privada sem armazenamento: o aviso volta na próxima visita.
    }
  },
};

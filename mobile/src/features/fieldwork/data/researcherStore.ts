import type { ResearcherStatus } from "./fieldworkRepository";

/**
 * Papel de pesquisadora de cada conta, um só para o app inteiro: quando ela
 * entra com o código da equipe, o início, o menu e o tour mudam na hora, sem
 * esperar outra tela recarregar.
 */
const values = new Map<string, ResearcherStatus>();
const listeners = new Set<() => void>();
const inflight = new Map<string, Promise<void>>();

export const researcherStore = {
  get: (uid: string): ResearcherStatus | undefined => values.get(uid),
  set(uid: string, status: ResearcherStatus) {
    if (values.get(uid) === status) return;
    values.set(uid, status);
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  /** Uma busca por conta de cada vez, mesmo com várias telas pedindo juntas. */
  refresh(uid: string, work: () => Promise<void>): Promise<void> {
    const running = inflight.get(uid);
    if (running) return running;
    const p = work().finally(() => inflight.delete(uid));
    inflight.set(uid, p);
    return p;
  },
  /** Testes. */
  reset() {
    values.clear();
    inflight.clear();
    listeners.forEach((l) => l());
  },
};

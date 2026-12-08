import type { QueuedVisit } from "../domain/visit";
import type { VisitQueue } from "../data/visitQueue";

export type VisitSender = {
  create(visit: QueuedVisit): Promise<void>;
  /** true se o registro já está no servidor (envio anterior que chegou). */
  exists(id: string): Promise<boolean>;
};

export type SyncResult = { sent: number; pending: number };

export const SEND_TIMEOUT_MS = 15_000;

/** Sem internet, o Firestore segura a gravação sem responder; o tempo-limite devolve o controle. */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/**
 * Envia a fila em ordem. Cada visita tem ID próprio, então reenviar é seguro:
 * se a gravação falhar mas o registro já existir, ela sai da fila. Na primeira
 * falha de verdade (sem rede), para e tenta de novo mais tarde.
 */
export async function syncVisits(queue: VisitQueue, sender: VisitSender, timeoutMs = SEND_TIMEOUT_MS): Promise<SyncResult> {
  const items = await queue.list();
  let sent = 0;
  for (const item of items) {
    try {
      await withTimeout(sender.create(item), timeoutMs);
    } catch {
      const already = await withTimeout(sender.exists(item.id), timeoutMs).catch(() => false);
      if (!already) return { sent, pending: items.length - sent };
    }
    await queue.remove(item.id);
    sent++;
  }
  return { sent, pending: 0 };
}

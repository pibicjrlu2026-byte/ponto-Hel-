import type { QueuedVisit } from "../domain/visit";
import { withTimeout } from "@/shared/async/withTimeout";
import type { VisitQueue } from "../data/visitQueue";

export { withTimeout };

export type VisitSender = {
  create(visit: QueuedVisit): Promise<void>;
  /** true se o registro já está no servidor (envio anterior que chegou). */
  exists(id: string): Promise<boolean>;
};

/** sentItems: as visitas que chegaram ao servidor nesta rodada. */
export type SyncResult = { sent: number; pending: number; sentItems: QueuedVisit[] };

export const SEND_TIMEOUT_MS = 15_000;

/**
 * Envia a fila em ordem. Cada visita tem ID próprio, então reenviar é seguro:
 * se a gravação falhar mas o registro já existir, ela sai da fila. Na primeira
 * falha de verdade (sem rede), para e tenta de novo mais tarde.
 */
export async function syncVisits(queue: VisitQueue, sender: VisitSender, timeoutMs = SEND_TIMEOUT_MS): Promise<SyncResult> {
  const items = await queue.list();
  let sent = 0;
  const sentItems: QueuedVisit[] = [];
  for (const item of items) {
    try {
      await withTimeout(sender.create(item), timeoutMs);
    } catch {
      const already = await withTimeout(sender.exists(item.id), timeoutMs).catch(() => false);
      if (!already) return { sent, pending: items.length - sent, sentItems };
    }
    await queue.remove(item.id);
    sentItems.push(item);
    sent++;
  }
  return { sent, pending: 0, sentItems };
}

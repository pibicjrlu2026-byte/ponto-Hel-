import { createLocalQueue, createVisitQueue, type LocalQueue, type VisitQueue } from "@/features/fieldwork/data/visitQueue";
import { firestoreFieldworkRepository } from "@/features/fieldwork/data/fieldworkRepository";
import { syncVisits } from "@/features/fieldwork/useCases/syncVisits";
import { ApiError } from "@/shared/api/client";
import type { QueuedRegistration, Registration } from "../domain/registry";
import { registryApi } from "./registryApi";

export type RegistrationQueue = LocalQueue<QueuedRegistration>;
const queues = new Map<string, RegistrationQueue>();
export function registrationQueue(uid: string): RegistrationQueue {
  const known = queues.get(uid);
  if (known) return known;
  const created = createLocalQueue<QueuedRegistration>(`registry.queue.${uid}`);
  queues.set(uid, created);
  return created;
}

/** A API entendeu e recusou: repetir não adianta. Sem rede, 5xx, login vencido e limite de uso, adianta. */
export const isRefusal = (e: unknown): e is ApiError => e instanceof ApiError && e.status >= 400 && e.status < 500 && ![401, 408, 429].includes(e.status);

type Send = (r: Registration) => Promise<unknown>;

/** Envia em ordem. Um cadastro recusado fica marcado e não trava os seguintes; sem rede, para. */
export async function syncRegistrations(queue: RegistrationQueue, send: Send = registryApi.register): Promise<{ sent: number; left: QueuedRegistration[] }> {
  let sent = 0;
  for (const { problem, ...item } of await queue.list()) {
    if (problem) continue;
    try {
      await send(item);
      await queue.remove(item.id);
      sent++;
    } catch (e) {
      if (!isRefusal(e)) break;
      await queue.add({ ...item, problem: e.message });
    }
  }
  return { sent, left: await queue.list() };
}

const running = new Map<string, Promise<{ sent: number; left: QueuedRegistration[] }>>();

/** Uma sincronização por conta de cada vez, mesmo com duas telas pedindo. */
export function syncAll(uid: string, legacy: VisitQueue = createVisitQueue(uid)) {
  const current = running.get(uid);
  if (current) return current;
  const work = (async () => {
    const old = await syncVisits(legacy, firestoreFieldworkRepository).catch(() => ({ sent: 0 }));
    const now = await syncRegistrations(registrationQueue(uid));
    return { sent: old.sent + now.sent, left: now.left };
  })().finally(() => running.delete(uid));
  running.set(uid, work);
  return work;
}

import { createLocalQueue, type LocalQueue } from "@/features/fieldwork/data/visitQueue";
import { apiRequest } from "@/shared/api/client";
import type { Position } from "@/features/fieldwork/domain/visit";
import type { DraftForm } from "../domain/registrationSteps";
import { isRefusal } from "./registrationQueue";

export type DraftInput = { id: string; step: number; form: DraftForm; position: Position | null };
/** `local`: ainda só neste aparelho, por falta de internet. */
export type Draft = DraftInput & { name: string; createdByName: string; mine: boolean; updatedAt: string; local?: boolean };

const url = (action: string) => `/api/points?action=${action}`;
export const draftsApi = {
  list: async () => (await apiRequest<{ drafts: Draft[] }>(url("drafts"), { auth: true })).drafts,
  save: (draft: DraftInput) => apiRequest<unknown>(url("save-draft"), { method: "POST", auth: true, body: draft }),
  remove: (id: string) => apiRequest<unknown>(url("delete-draft"), { method: "POST", auth: true, body: { id } }),
};

const queues = new Map<string, LocalQueue<Draft>>();
const localDrafts = (uid: string) => {
  const queue = queues.get(uid) ?? createLocalQueue<Draft>(`registry.drafts.${uid}`);
  queues.set(uid, queue);
  return queue;
};

// Em ordem: um salvamento atrasado não pode passar por cima do mais novo nem recriar um rascunho já enviado.
let last: Promise<unknown> = Promise.resolve();
const inOrder = <T>(work: () => Promise<T>): Promise<T> => {
  const next = last.then(work, work);
  last = next.catch(() => undefined);
  return next;
};

/** Guarda no servidor; sem internet, neste aparelho. false: não deu para guardar. */
export const saveDraft = (uid: string, draft: DraftInput): Promise<boolean> =>
  inOrder(async () => {
    try {
      await draftsApi.save(draft);
      await localDrafts(uid).remove(draft.id).catch(() => undefined);
      return true;
    } catch (e) {
      if (isRefusal(e)) return false;
      return localDrafts(uid).add({ ...draft, name: draft.form.name, createdByName: "", mine: true, updatedAt: new Date().toISOString(), local: true }).then(() => true, () => false);
    }
  });

/** Espera os salvamentos em andamento e tira a cópia do aparelho; no servidor, enviar o cadastro já apaga o rascunho. */
export const closeDraft = (uid: string, id: string): Promise<void> => inOrder(() => localDrafts(uid).remove(id).catch(() => undefined));

export const discardDraft = (uid: string, id: string): Promise<void> =>
  inOrder(async () => {
    await draftsApi.remove(id);
    await localDrafts(uid).remove(id);
  });

/** Os do servidor e os que ficaram no aparelho, que sobem assim que houver internet. */
export async function loadDrafts(uid: string): Promise<Draft[]> {
  const kept = await localDrafts(uid).list().catch(() => [] as Draft[]);
  for (const { id, step, form, position } of kept) await saveDraft(uid, { id, step, form, position });
  const local = kept.length ? await localDrafts(uid).list().catch(() => kept) : [];
  const remote = await draftsApi.list().catch((e: unknown) => {
    if (local.length) return [] as Draft[];
    throw e;
  });
  return [...local, ...remote.filter((d) => !local.some((l) => l.id === d.id))];
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useDebounced } from "@/shared/hooks/useDebounced";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { registrationQueue, syncAll } from "../data/registrationQueue";
import { registryApi } from "../data/registryApi";
import { onRegistryChanged, onRegistryRemoved, registryChanged } from "../data/registryEvents";
import type { QueuedRegistration, RegistryFilter, RegistryScope } from "../domain/registry";

const RETRY_MS = 30_000;

/** Onde a pessoa parou na lista: abrir um ponto ou o relatório e voltar não recomeça do zero. */
let last: { uid: string | null; scope: RegistryScope; filter: RegistryFilter; search: string; page: number } | null = null;

/** Lista de pontos: escopo, filtro e busca no servidor, com páginas de 5. */
export function useRegistry(initialScope: RegistryScope) {
  const uid = useAuth().user?.uid ?? null;
  const [start] = useState(() => (last && last.uid === uid ? last : null));
  const [scope, setScope] = useState(start?.scope ?? initialScope);
  const [filter, setFilter] = useState<RegistryFilter>(start?.filter ?? "todos");
  const [search, setSearch] = useState(start?.search ?? "");
  const term = useDebounced(search.trim());
  const q = usePagedQuery(`${scope}|${filter}|${term}`, (page) => registryApi.list({ page, scope, filter, search: term }), true, start?.page);
  const { reload, page } = q;
  useEffect(() => {
    last = { uid, scope, filter, search, page };
  }, [uid, scope, filter, search, page]);
  useEffect(() => onRegistryChanged(() => void reload()), [reload]);
  const [removed, setRemoved] = useState<readonly string[]>([]);
  useEffect(() => onRegistryRemoved((id) => setRemoved((ids) => [...ids, id])), []);
  const data = useMemo(() => (q.data && removed.length ? { ...q.data, items: q.data.items.filter((i) => !removed.includes(i.id)) } : q.data), [q.data, removed]);
  return { ...q, data, scope, setScope, filter, setFilter, search, setSearch };
}

/** Cadastros feitos sem internet: envia ao abrir, ao voltar para o app e de tempos em tempos. */
export function usePendingRegistrations() {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [queued, setQueued] = useState<QueuedRegistration[]>([]);
  const alive = useRef(true);
  const sync = useCallback(async () => {
    if (!uid) return;
    const result = await syncAll(uid).catch(() => null);
    if (!result || !alive.current) return;
    setQueued(result.left);
    if (result.sent) registryChanged();
  }, [uid]);
  useEffect(() => {
    alive.current = true;
    void sync();
    const state = AppState.addEventListener("change", (s) => s === "active" && void sync());
    const refresh = onRegistryChanged(() => {
      if (uid) void registrationQueue(uid).list().then((l) => alive.current && setQueued(l)).catch(() => undefined);
    });
    return () => {
      alive.current = false;
      state.remove();
      refresh();
    };
  }, [sync, uid]);
  const waiting = queued.some((i) => !i.problem);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void sync(), RETRY_MS);
    return () => clearInterval(timer);
  }, [waiting, sync]);
  const discard = async (id: string) => {
    if (!uid) return;
    await registrationQueue(uid).remove(id);
    setQueued((l) => l.filter((i) => i.id !== id));
  };
  return { queued, discard };
}

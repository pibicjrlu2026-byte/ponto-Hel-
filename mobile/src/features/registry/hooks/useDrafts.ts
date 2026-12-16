import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { loadDrafts, type Draft } from "../data/drafts";
import { onRegistryChanged } from "../data/registryEvents";

/** Cadastros começados e não enviados: os próprios; a administração recebe todos. */
export function useDrafts() {
  const uid = useAuth().user?.uid ?? null;
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const turn = useRef(0);
  const load = useCallback(async () => {
    if (!uid) return;
    const mine = ++turn.current;
    try {
      const list = await loadDrafts(uid);
      if (mine !== turn.current) return;
      setDrafts(list);
      setError(null);
    } catch {
      if (mine === turn.current) setError("Não foi possível carregar os rascunhos.");
    }
  }, [uid]);
  useEffect(() => {
    void load();
    const stop = onRegistryChanged(() => void load());
    return () => {
      turn.current++;
      stop();
    };
  }, [load]);
  return { drafts, error, reload: load };
}

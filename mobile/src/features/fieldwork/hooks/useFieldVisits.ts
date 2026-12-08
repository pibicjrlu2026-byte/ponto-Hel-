import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { firestoreFieldworkRepository, type FieldworkRepository } from "../data/fieldworkRepository";
import { createVisitQueue, type VisitQueue } from "../data/visitQueue";
import type { MappedShop, QueuedVisit } from "../domain/visit";
import { SEND_TIMEOUT_MS, syncVisits, withTimeout } from "../useCases/syncVisits";

const RETRY_MS = 30_000;

/** Lista da equipe de campo e envio da fila local quando há internet. */
export function useFieldVisits(repo: FieldworkRepository = firestoreFieldworkRepository, queueFor: (uid: string) => VisitQueue = createVisitQueue) {
  const { user, profile } = useAuth();
  const queue = useMemo(() => (user ? queueFor(user.uid) : null), [user, queueFor]);
  const [shops, setShops] = useState<MappedShop[]>([]);
  const [queued, setQueued] = useState<QueuedVisit[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const running = useRef(false);

  const refresh = useCallback(async () => {
    if (!queue || running.current) return;
    running.current = true;
    setSyncing(true);
    try {
      const result = await syncVisits(queue, repo).catch(() => null);
      setQueued(await queue.list().catch(() => []));
      if (result?.sent) setNotice(result.sent === 1 ? "1 visita enviada." : `${result.sent} visitas enviadas.`);
      try {
        setShops(await withTimeout(repo.list(), SEND_TIMEOUT_MS));
        setError(null);
      } catch {
        setError("Sem conexão. Visitas novas ficam salvas no aparelho.");
      }
    } finally {
      running.current = false;
      setSyncing(false);
      setLoaded(true);
    }
  }, [queue, repo]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  // Ao voltar para o app e, com fila pendente, de tempos em tempos.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => s === "active" && void refresh());
    return () => sub.remove();
  }, [refresh]);
  useEffect(() => {
    if (queued.length === 0) return;
    const timer = setInterval(() => void refresh(), RETRY_MS);
    return () => clearInterval(timer);
  }, [queued.length, refresh]);

  const uid = user?.uid ?? null;
  const name = profile?.name ?? null;
  const me = useMemo(() => (uid && name ? { uid, name } : null), [uid, name]);

  const validate = useCallback(
    async (shop: MappedShop, approved: boolean) => {
      if (!me) return;
      try {
        await withTimeout(repo.validate(shop.id, approved, me), SEND_TIMEOUT_MS);
        setNotice(approved ? "Registro validado." : "Registro marcado como não confere.");
      } catch {
        setError("Não foi possível validar. Confira a internet.");
      }
      await refresh();
    },
    [repo, refresh, me],
  );

  const invite = useCallback(
    async (shop: MappedShop) => {
      if (!me) return;
      try {
        await withTimeout(repo.createInvite(shop, me), SEND_TIMEOUT_MS);
        setNotice("Convite criado. Passe o código para o comércio.");
      } catch {
        setError("Não foi possível criar o convite.");
      }
      await refresh();
    },
    [repo, refresh, me],
  );

  return { uid, shops, queued, loaded, syncing, error, notice, refresh, validate, invite };
}

import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { firestoreFieldworkRepository, type FieldworkRepository } from "../data/fieldworkRepository";
import { createVisitQueue, type VisitQueue } from "../data/visitQueue";
import type { MappedShop, QueuedVisit } from "../domain/visit";
import { fieldworkApi, type ShopStage } from "../data/fieldworkApi";
import { sendInvitesFor } from "../useCases/sendInvites";
import { SEND_TIMEOUT_MS, syncVisits, withTimeout } from "../useCases/syncVisits";

const RETRY_MS = 30_000;

/** Lista da equipe de campo e envio da fila local quando há internet. */
export function useFieldVisits(
  repo: FieldworkRepository = firestoreFieldworkRepository,
  queueFor: (uid: string) => VisitQueue = createVisitQueue,
  api: Pick<typeof fieldworkApi, "sendInvite" | "stages"> = fieldworkApi,
) {
  const { user, profile } = useAuth();
  const queue = useMemo(() => (user ? queueFor(user.uid) : null), [user, queueFor]);
  const [shops, setShops] = useState<MappedShop[]>([]);
  const [stages, setStages] = useState<Record<string, ShopStage>>({});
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
      if (result?.sent) {
        const invite = await sendInvitesFor(result.sentItems, api.sendInvite);
        setNotice([result.sent === 1 ? "1 visita enviada." : `${result.sent} visitas enviadas.`, invite].filter(Boolean).join(" "));
      }
      try {
        setShops(await withTimeout(repo.list(), SEND_TIMEOUT_MS));
        setError(null);
        // Etapa até o mapa (conta, e-mail, formação, aprovação): vem da API; sem ela, o card mostra só o registro.
        setStages(await api.stages().catch(() => ({})));
      } catch {
        setError("Sem conexão. Visitas novas ficam salvas no aparelho.");
      }
    } finally {
      running.current = false;
      setSyncing(false);
      setLoaded(true);
    }
  }, [queue, repo, api]);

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

  const emailInvite = useCallback(
    async (shop: MappedShop) => {
      try {
        const { email } = await api.sendInvite(shop.id);
        setNotice(`Convite enviado para ${email}.`);
        setError(null);
      } catch (e) {
        setError(e instanceof Error && e.message ? e.message : "Não deu para enviar o convite agora.");
      }
      await refresh();
    },
    [api, refresh],
  );

  return { uid, shops, stages, queued, loaded, syncing, error, notice, refresh, validate, invite, emailInvite };
}

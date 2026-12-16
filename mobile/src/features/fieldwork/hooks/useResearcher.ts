import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { firestoreFieldworkRepository, type FieldworkRepository, type ResearcherStatus } from "../data/fieldworkRepository";
import { fieldworkApi } from "../data/fieldworkApi";
import { roleCache } from "../data/roleCache";
import { researcherStore } from "../data/researcherStore";
import { ApiError } from "@/shared/api/client";
import { SEND_TIMEOUT_MS, withTimeout } from "../useCases/syncVisits";

/** Papel de pesquisadora da conta atual e o pedido de acesso. */
export function useResearcher(repo: FieldworkRepository = firestoreFieldworkRepository) {
  const { user, profile, verified, reload: reloadProfile } = useAuth();
  const uid = user && verified ? user.uid : null;
  const read = () => (uid ? researcherStore.get(uid) : undefined);
  const stored = useSyncExternalStore(researcherStore.subscribe, read, read);
  const status: ResearcherStatus | "loading" = !uid ? "none" : (stored ?? "loading");
  const setStatus = (s: ResearcherStatus) => uid && researcherStore.set(uid, s);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!uid) return;
    // Primeiro o último papel guardado no aparelho (rápido), depois o do servidor.
    if (!researcherStore.get(uid)) {
      const cached = await roleCache.read(uid);
      if (cached && !researcherStore.get(uid)) researcherStore.set(uid, cached);
    }
    await researcherStore.refresh(uid, async () => {
      try {
        const fresh = await withTimeout(repo.status(uid), SEND_TIMEOUT_MS);
        researcherStore.set(uid, fresh);
        await roleCache.write(uid, fresh);
      } catch {
        // Sem internet: fica com o último papel conhecido neste aparelho.
        if (!researcherStore.get(uid)) researcherStore.set(uid, "none");
      }
    });
  }, [uid, repo]);

  useEffect(() => {
    void load();
  }, [load]);

  const request = useGuardedAction(async (school: string) => {
    if (!user || !profile) return;
    try {
      await repo.requestAccess({ uid: user.uid, name: profile.name }, school);
      setError(null);
      setStatus("requested");
    } catch {
      setError("Não foi possível enviar o pedido.");
    }
  });

  const redeem = useGuardedAction(async (code: string) => {
    if (!user) return;
    try {
      const result = await fieldworkApi.redeemCode(code);
      setError(null);
      if (result.role === "researcher") {
        setStatus("researcher");
        await roleCache.write(user.uid, "researcher");
      } else {
        await reloadProfile();
      }
    } catch (e) {
      setError(e instanceof ApiError && e.status === 429 ? "Muitas tentativas. Espere 15 minutos." : e instanceof ApiError && e.status >= 400 && e.status < 500 ? "Código inválido, usado ou vencido. Confira com a coordenação." : "Sem conexão. Tente de novo.");
    }
  });

  return { status, error, request, redeem, canRequest: profile?.role === "user" };
}

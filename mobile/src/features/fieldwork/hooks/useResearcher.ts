import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { firestoreFieldworkRepository, type FieldworkRepository, type ResearcherStatus } from "../data/fieldworkRepository";
import { fieldworkApi } from "../data/fieldworkApi";
import { roleCache } from "../data/roleCache";
import { ApiError } from "@/shared/api/client";
import { SEND_TIMEOUT_MS, withTimeout } from "../useCases/syncVisits";

/** Papel de pesquisadora da conta atual e o pedido de acesso. */
export function useResearcher(repo: FieldworkRepository = firestoreFieldworkRepository) {
  const { user, profile, verified } = useAuth();
  const [status, setStatus] = useState<ResearcherStatus | "loading">("loading");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user || !verified) return setStatus("none");
    try {
      const fresh = await withTimeout(repo.status(user.uid), SEND_TIMEOUT_MS);
      setStatus(fresh);
      await roleCache.write(user.uid, fresh);
    } catch {
      // Sem internet: usa o último papel conhecido neste aparelho.
      setStatus((await roleCache.read(user.uid)) ?? "none");
    }
  }, [user, verified, repo]);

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
      await fieldworkApi.redeemCode(code);
      setError(null);
      setStatus("researcher");
      await roleCache.write(user.uid, "researcher");
    } catch (e) {
      setError(e instanceof ApiError && e.status === 429 ? "Muitas tentativas. Espere 15 minutos." : e instanceof ApiError && e.status === 403 ? "Código inválido." : "Sem conexão. Tente de novo.");
    }
  });

  return { status, error, request, redeem, canRequest: profile?.role === "user" };
}

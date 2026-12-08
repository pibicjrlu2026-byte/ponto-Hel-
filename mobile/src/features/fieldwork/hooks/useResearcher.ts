import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { firestoreFieldworkRepository, type FieldworkRepository, type ResearcherStatus } from "../data/fieldworkRepository";
import { roleCache } from "../data/roleCache";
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

  return { status, error, request, canRequest: profile?.role === "user" };
}

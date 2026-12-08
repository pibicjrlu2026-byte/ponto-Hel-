import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { confirmDialog } from "@/shared/ui/confirm";
import {
  firestoreResearchersAdminRepository,
  type Researcher,
  type ResearcherRequest,
  type ResearchersAdminRepository,
} from "../data/researchersAdminRepository";

/** Tela do admin: pedidos de acesso e pesquisadoras ativas. */
export function useResearchersAdmin(repo: ResearchersAdminRepository = firestoreResearchersAdminRepository) {
  const { user } = useAuth();
  const [requests, setRequests] = useState<ResearcherRequest[]>([]);
  const [researchers, setResearchers] = useState<Researcher[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [r, p] = await Promise.all([repo.listRequests(), repo.listResearchers()]);
      setRequests(r);
      setResearchers(p);
      setError(null);
    } catch {
      setError("Sem permissão ou sem conexão.");
    }
  }, [repo]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = useCallback(
    async (fn: () => Promise<void>) => {
      try {
        await fn();
      } catch {
        setError("Não foi possível salvar.");
      }
      await load();
    },
    [load],
  );

  const grant = (r: ResearcherRequest) => (user ? run(() => repo.grant(r, user.uid)) : Promise.resolve());
  const deny = (r: ResearcherRequest) => run(() => repo.deny(r.uid));
  const revoke = async (p: Researcher) => {
    const ok = await confirmDialog({
      title: "Retirar acesso?",
      message: `${p.name} deixa de ver e registrar a coleta em campo. Os registros feitos continuam.`,
      confirmLabel: "Retirar",
    });
    if (ok) await run(() => repo.revoke(p.uid));
  };

  return { requests, researchers, error, grant, deny, revoke };
}

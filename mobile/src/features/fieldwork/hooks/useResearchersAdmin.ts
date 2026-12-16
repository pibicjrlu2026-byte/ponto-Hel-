import { useCallback, useEffect, useState } from "react";
import { confirmDialog } from "@/shared/ui/confirm";
import {
  firestoreResearchersAdminRepository,
  type Researcher,
  type ResearcherRequest,
  type ResearchersAdminRepository,
} from "../data/researchersAdminRepository";

/** Tela do admin: pedidos de acesso e pesquisadoras ativas. */
export function useResearchersAdmin(repo: ResearchersAdminRepository = firestoreResearchersAdminRepository) {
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

  const grant = (r: ResearcherRequest) => run(() => repo.resolveRequest(r.uid, "grant"));
  const deny = (r: ResearcherRequest) => run(() => repo.resolveRequest(r.uid, "deny"));
  const revoke = async (p: Researcher) => {
    const ok = await confirmDialog({
      title: "Retirar acesso?",
      message: `${p.name} deixa de ver e cadastrar pontos de acolhimento. Os registros feitos continuam.`,
      confirmLabel: "Retirar",
    });
    if (ok) await run(() => repo.revoke(p.uid));
  };

  const dismissError = useCallback(() => setError(null), []);
  return { requests, researchers, error, grant, deny, revoke, dismissError };
}

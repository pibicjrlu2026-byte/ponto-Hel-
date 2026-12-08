import { useCallback, useEffect, useState } from "react";
import { firestoreAdminRepository, type AdminRepository, type Decision, type PendingPoint } from "../data/adminRepository";

export function usePendingPoints(repo: AdminRepository = firestoreAdminRepository) {
  const [points, setPoints] = useState<PendingPoint[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setPoints(await repo.listPending());
      setError(null);
    } catch {
      setError("Sem permissão ou sem conexão.");
    }
  }, [repo]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = useCallback(
    async (id: string, status: Decision) => {
      try {
        await repo.decide(id, status);
      } catch {
        setError("Não foi possível salvar a decisão.");
      }
      await load();
    },
    [repo, load],
  );

  return { points, error, decide };
}

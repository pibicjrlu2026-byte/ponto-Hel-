import { useCallback, useEffect, useState } from "react";
import type { PointStatus } from "@/features/points/domain/types";
import { firestoreAdminRepository, type AdminPoint, type AdminRepository } from "../data/adminRepository";

/** Pontos por situação: pendentes, liberados ou bloqueados (issue #112). */
export function useAdminPoints(repo: AdminRepository = firestoreAdminRepository) {
  const [status, setStatus] = useState<PointStatus>("pending");
  const [points, setPoints] = useState<AdminPoint[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setPoints(null);
    try {
      setPoints(await repo.list(status));
      setError(null);
    } catch {
      setPoints([]);
      setError("Sem permissão ou sem conexão.");
    }
  }, [repo, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const dismissError = useCallback(() => setError(null), []);
  return { status, setStatus, points, error, reload: load, dismissError };
}

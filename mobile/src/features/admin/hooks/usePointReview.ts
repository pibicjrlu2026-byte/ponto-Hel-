import { useEffect, useState } from "react";
import { ApiError } from "@/shared/api/client";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { firestoreAdminRepository, type AdminPoint, type AdminPointDetails, type AdminRepository } from "../data/adminRepository";
import type { CriterionId } from "../domain/criteria";
import { decisionProblem, toggleCriterion, type Decision } from "../domain/decision";

/** Conferência de um ponto: dados privados, checklist, motivo e a decisão. `onError` devolve true quando já tratou o erro. */
export function usePointReview(point: AdminPoint, onDecided: () => void, repo: AdminRepository = firestoreAdminRepository, onError?: (error: unknown) => boolean) {
  const [details, setDetails] = useState<AdminPointDetails | null>(null);
  const [criteria, setCriteria] = useState<CriterionId[]>([]);
  const [reason, setReason] = useState("");
  const [incomplete, setIncomplete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void repo
      .details(point.id)
      .catch((): AdminPointDetails => {
        setIncomplete(true);
        return { cnpj: point.cnpj, ownerName: null, decisions: [] };
      })
      .then(setDetails);
  }, [repo, point.id, point.cnpj]);

  const toggle = (id: CriterionId) => setCriteria((list) => toggleCriterion(list, id));

  const decide = useGuardedAction(async (status: Decision) => {
    const problem = decisionProblem(status, criteria, reason);
    setError(problem);
    if (problem) return;
    try {
      await repo.decide({ pointId: point.id, status, criteria, reason });
      onDecided();
    } catch (e) {
      if (onError?.(e)) return;
      setError(e instanceof ApiError && e.status >= 400 && e.status < 500 ? e.message : "Não foi possível salvar a decisão.");
    }
  });

  return { details, incomplete, criteria, toggle, reason, setReason, error, decide };
}

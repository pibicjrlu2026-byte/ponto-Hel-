import { useCallback, useEffect, useState } from "react";
import { researchRepository } from "../data/researchRepository";
import type { Company } from "../domain/companies";

/** Todos os estabelecimentos para o painel (pendentes, ativos e bloqueados). */
export function useCompanies() {
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setCompanies(await researchRepository.companies());
      setError(null);
    } catch {
      setError("Não foi possível carregar os estabelecimentos.");
    }
  }, []);
  const dismissError = useCallback(() => setError(null), []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { companies, error, reload, dismissError };
}

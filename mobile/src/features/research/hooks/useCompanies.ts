import { useCallback, useEffect, useState } from "react";
import { companyApi, type CompanyPage } from "@/features/company/data/companyApi";
import type { Company } from "../domain/companies";
type CompanyCounts = NonNullable<CompanyPage["counts"]>;
type CompanyListState = { companies: Company[] | null; error: string | null; reload: (page?: number, status?: Company["status"], onPages?: (pages: number) => void, onCounts?: (counts: CompanyCounts) => void) => Promise<void>; dismissError: () => void; counts?: CompanyCounts };

/** Todos os pontos de acolhimento para o painel (pendentes, ativos e bloqueados). */
export function useCompanies(): CompanyListState {
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState<CompanyCounts | undefined>();
  const reload = useCallback(async (page = 1, status?: Company["status"], onPages?: (pages: number) => void, onCounts?: (counts: CompanyCounts) => void) => {
    try {
      const result = await companyApi.list(page, 5, status);
      setCompanies(result.items);
      onPages?.(result.pages);
      if (result.counts) { setCounts(result.counts); onCounts?.(result.counts); }
      setError(null);
    } catch {
      setError("Não foi possível carregar os pontos de acolhimento.");
    }
  }, []);
  const dismissError = useCallback(() => setError(null), []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { companies, error, reload, dismissError, counts };
}

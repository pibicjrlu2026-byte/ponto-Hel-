import { useCallback, useEffect, useRef, useState } from "react";
import { companyApi, type CompanyPage } from "@/features/company/data/companyApi";
import type { Company } from "../domain/companies";
type CompanyCounts = NonNullable<CompanyPage["counts"]>;
type CompanyListState = { companies: Company[] | null; error: string | null; reload: (page?: number, status?: Company["status"], onPages?: (pages: number) => void, onCounts?: (counts: CompanyCounts) => void) => Promise<void>; dismissError: () => void; counts?: CompanyCounts };

/** Todos os pontos de acolhimento para o painel (pendentes, ativos e bloqueados). */
export function useCompanies(): CompanyListState {
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState<CompanyCounts | undefined>();
  const cache = useRef(new Map<string, CompanyPage>());
  const requests = useRef(new Map<string, Promise<CompanyPage>>());
  const keyFor = (page: number, status?: Company["status"]) => `${status ?? "all"}:${page}`;
  const fetchPage = useCallback(async (page: number, status?: Company["status"]) => {
    const key = keyFor(page, status);
    const cached = cache.current.get(key);
    if (cached) return cached;
    const running = requests.current.get(key);
    if (running) return running;
    const request = companyApi.list(page, 5, status).then((result) => {
      cache.current.set(key, result);
      return result;
    }).finally(() => requests.current.delete(key));
    requests.current.set(key, request);
    return request;
  }, []);
  const reload = useCallback(async (page = 1, status?: Company["status"], onPages?: (pages: number) => void, onCounts?: (counts: CompanyCounts) => void) => {
    try {
      const result = await fetchPage(page, status);
      setCompanies(result.items);
      onPages?.(result.pages);
      if (result.counts) { setCounts(result.counts); onCounts?.(result.counts); }
      setError(null);
      if (page > 1) void fetchPage(page - 1, status).catch(() => undefined);
      if (page < result.pages) void fetchPage(page + 1, status).catch(() => undefined);
    } catch {
      setError("Não foi possível carregar os pontos de acolhimento.");
    }
  }, [fetchPage]);
  const dismissError = useCallback(() => setError(null), []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { companies, error, reload, dismissError, counts };
}

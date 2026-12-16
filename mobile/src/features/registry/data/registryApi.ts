import { apiRequest } from "@/shared/api/client";
import type { Registration, RegistryFilter, RegistryItem, RegistryPage, RegistryReport, RegistryScope } from "../domain/registry";

export type RegistryQuery = { page: number; scope: RegistryScope; filter: RegistryFilter; search: string };
export type ReportQuery = { filter: string; shopType: string; women: string };
const BASE = "/api/points";
const SEND_TIMEOUT_MS = 20_000;

const query = (action: string, values: Record<string, string | number>) => {
  const params = new URLSearchParams({ action });
  for (const [k, v] of Object.entries(values)) if (v !== "") params.set(k, String(v));
  return `${BASE}?${params}`;
};

/** Cadastro único de pontos. A API decide o que cada perfil pode ver e fazer. */
export const registryApi = {
  list: (q: RegistryQuery) => apiRequest<RegistryPage>(query("registry", { page: q.page, limit: 5, scope: q.scope, filter: q.filter, search: q.search.trim() }), { auth: true }),
  one: (id: string) => apiRequest<RegistryItem>(query("registry-item", { id }), { auth: true }),
  report: (q: ReportQuery) => apiRequest<RegistryReport>(query("registry-report", q), { auth: true }),
  register: ({ id, ...rest }: Registration) => apiRequest<{ id: string; created: boolean }>(query("register", {}), { method: "POST", auth: true, body: { id, ...rest }, timeoutMs: SEND_TIMEOUT_MS }),
  /** Edição de ponto já aprovado; `requestedAt` diz qual pedido a pessoa viu. */
  decideEdit: (d: { pointId: string; approved: boolean; requestedAt: number; reason: string }) => apiRequest<unknown>(query("decide-edit", {}), { method: "POST", auth: true, body: d }),
  /** `reason`: obrigatório para recusar; quem cadastrou lê. */
  decideVisit: (id: string, approved: boolean, reason: string) => apiRequest<unknown>(query("decide-visit", {}), { method: "POST", auth: true, body: approved ? { id, approved } : { id, approved, reason } }),
};

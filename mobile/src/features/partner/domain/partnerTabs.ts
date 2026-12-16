import type { AlertStatus, IncomingAlert } from "@/features/alerts/domain/types";

/** Abas do estabelecimento: só atendimentos, formação e conta (sem mapa nem disfarce). */
export type PartnerTab = "inicio" | "solicitacoes" | "formacao" | "conta";
export const PARTNER_TABS: { id: PartnerTab; label: string }[] = [
  { id: "inicio", label: "Início" },
  { id: "solicitacoes", label: "Solicitações" },
  { id: "formacao", label: "Formação" },
  { id: "conta", label: "Perfil" },
];

export type RequestFilter = "abertas" | "andamento" | "concluidas";
export const REQUEST_FILTERS: { id: RequestFilter; label: string; status: AlertStatus }[] = [
  { id: "abertas", label: "Em aberto", status: "open" },
  { id: "andamento", label: "Em andamento", status: "acknowledged" },
  { id: "concluidas", label: "Concluídas", status: "closed" },
];

/** Só os pedidos feitos ao estabelecimento (não os de contato de confiança), na etapa escolhida. */
export function requestsIn(alerts: readonly IncomingAlert[], filter: RequestFilter): IncomingAlert[] {
  const status = REQUEST_FILTERS.find((f) => f.id === filter)!.status;
  return alerts.filter((a) => a.toType === "company" && a.status === status);
}

export function countByFilter(alerts: readonly IncomingAlert[]): Record<RequestFilter, number> {
  return { abertas: requestsIn(alerts, "abertas").length, andamento: requestsIn(alerts, "andamento").length, concluidas: requestsIn(alerts, "concluidas").length };
}

/** Registro de operações (GET /api/admin/ops): falhas e ações concluídas, sem dados pessoais. */
export type OpsEvent = {
  id?: string;
  at: string;
  level: "info" | "warn" | "error";
  source: "api" | "app";
  route: string;
  method: string;
  status: number;
  durationMs: number;
  requestId: string;
  message: string | null;
  reviewStatus?: OpsReviewStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
};
export type OpsReport = { errors24h: number; completed24h: number; events: OpsEvent[] };
export type OpsReviewStatus = "open" | "under_analysis" | "reviewed" | "ignored";
export type OpsCategory = "operational" | "security" | "network";

export const OPS_REVIEW_OPTIONS: { id: Exclude<OpsReviewStatus, "open">; label: string }[] = [
  { id: "under_analysis", label: "Em análise" },
  { id: "reviewed", label: "Revisado" },
  { id: "ignored", label: "Ignorar" },
];

export const OPS_REVIEW_LABELS: Record<OpsReviewStatus, string> = {
  open: "Pendente de revisão",
  under_analysis: "Em análise",
  reviewed: "Revisado",
  ignored: "Ignorado",
};

/** Categorizes only from safe event metadata; no request payload is needed. */
export function opsCategory(event: Pick<OpsEvent, "status" | "message" | "source" | "method">): OpsCategory {
  if (
    (event.status === 0 && (event.source === "api" || event.method === "APP-API")) ||
    /network|fetch failed|timeout|timed out|connection|offline/i.test(event.message ?? "")
  ) return "network";
  if ([401, 403, 429].includes(event.status) || /permission denied|unauthorized|forbidden/i.test(event.message ?? "")) return "security";
  return "operational";
}

export const OPS_CATEGORY_LABELS: Record<OpsCategory, string> = {
  operational: "Erro operacional",
  security: "Segurança e autorização",
  network: "Conectividade",
};

/** Nome legível do que aconteceu, pela rota. */
const ACTIONS: [RegExp, string][] = [
  [/client-error|^APP/, "Falha no app"],
  [/\/api\/alerts\?action=cancel/, "Alerta encerrado"],
  [/\/api\/alerts\?action=justify/, "Cancelamento justificado"],
  [/\/api\/alerts/, "Alerta enviado"],
  [/decide-point/, "Decisão sobre ponto"],
  [/training\/publish$|action=publish/, "Protocolo publicado"],
  [/export-link/, "Exportação gerada"],
  [/\/api\/training\?action=submit|\/api\/training\/submit/, "Formação concluída"],
  [/\/api\/training/, "Progresso na formação"],
  [/researcher-code/, "Código de pesquisadora usado"],
  [/password-reset/, "Recuperação de senha"],
  [/email-verification/, "Confirmação de e-mail"],
  [/fieldwork|preparing/, "Cadastro de ponto"],
  [/\/api\/devices/, "Aparelho registrado"],
  [/\/api\/locations/, "Trajeto compartilhado"],
  [/delete-account/, "Conta excluída"],
  [/clear-history/, "Histórico apagado"],
  [/\/api\/cron/, "Rotina diária"],
  [/usage/, "Uso registrado"],
];

export function opsLabel(e: Pick<OpsEvent, "route" | "method" | "source">): string {
  const key = e.source === "app" ? `APP ${e.route}` : e.route;
  return ACTIONS.find(([re]) => re.test(key))?.[1] ?? e.route;
}

export type OpsFilter = "erros" | "concluidos" | "tudo";
export const OPS_FILTERS: { id: OpsFilter; label: string }[] = [
  { id: "erros", label: "Falhas" },
  { id: "concluidos", label: "Concluídos" },
  { id: "tudo", label: "Tudo" },
];

export function filterOps(events: OpsEvent[], filter: OpsFilter): OpsEvent[] {
  if (filter === "erros") return events.filter((e) => e.level === "error");
  if (filter === "concluidos") return events.filter((e) => e.level === "info");
  return events;
}

/** Falhas das últimas 24 h que aconteceram depois da última vez que a pessoa abriu ou dispensou o aviso. */
export function unseenFailures(events: readonly OpsEvent[], viewedAt: string | null, now: number): number {
  const since = Math.max(viewedAt ? Date.parse(viewedAt) || 0 : 0, now - 86_400_000);
  return events.filter((e) => e.level === "error" && Date.parse(e.at) > since).length;
}

/** Momento da falha mais recente: é o que se guarda como "visto". */
export const latestFailure = (events: readonly OpsEvent[]): string | null => events.filter((e) => e.level === "error").map((e) => e.at).sort().at(-1) ?? null;

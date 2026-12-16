import type { BadgeTone } from "@/shared/ui/StatusBadge";

export type OpsProfile = "admin" | "researcher" | "company" | "user";

/** Registro de operações (GET /api/admin/ops): falhas e ações concluídas. */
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
  actorProfile?: OpsProfile | null;
  /** Só da equipe e dos pontos; a usuária nunca é identificada. */
  actorName?: string | null;
  device?: string | null;
  place?: string | null;
  fields?: string[];
  reviewStatus?: OpsReviewStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewerName?: string | null;
};
export type OpsReport = { errors24h: number; completed24h: number; events: OpsEvent[] };
export type OpsReviewStatus = "open" | "under_analysis" | "reviewed" | "ignored";
export type OpsCategory = "operational" | "security" | "network";

export const OPS_REVIEW: Record<OpsReviewStatus, { label: string; tone: BadgeTone }> = {
  open: { label: "Pendente de revisão", tone: "warning" },
  under_analysis: { label: "Em análise", tone: "info" },
  reviewed: { label: "Revisado", tone: "success" },
  ignored: { label: "Ignorado", tone: "neutral" },
};

const reviewOption = (value: OpsReviewStatus) => ({ value, ...OPS_REVIEW[value] });
/** "Pendente" só aparece enquanto é a situação atual: não dá para voltar a ela. */
export const reviewOptions = (current: OpsReviewStatus) => [...(current === "open" ? [reviewOption("open")] : []), ...(["under_analysis", "reviewed", "ignored"] as const).map(reviewOption)];

const PROFILE_LABEL: Record<OpsProfile, string> = { admin: "Administração", researcher: "Pesquisadora", company: "Ponto de acolhimento", user: "Usuária" };
/** Eventos de antes da auditoria não têm estes dados. */
const MISSING = "Não registrado neste evento";

export function actorText(e: Pick<OpsEvent, "actorProfile" | "actorName">): string {
  if (e.actorProfile === undefined) return MISSING;
  if (!e.actorProfile) return "Sem login (ou rotina do sistema)";
  if (e.actorProfile === "user") return "Usuária (identidade protegida)";
  return `${e.actorName ?? "Conta sem nome"} · ${PROFILE_LABEL[e.actorProfile]}`;
}

const FIELD_LABEL: Record<string, string> = {
  name: "nome", phone: "telefone", email: "e-mail", address: "endereço", cnpj: "CNPJ", cpf: "CPF", document: "documento",
  lat: "latitude", lng: "longitude", schedule: "horário", hours: "horário", status: "situação", code: "código", password: "senha",
  justification: "justificativa", modules: "etapas", id: "identificador", eventId: "identificador", activity: "atividade",
};

export const fieldsText = (e: Pick<OpsEvent, "fields">): string =>
  !e.fields ? MISSING : [...new Set(e.fields.map((f) => FIELD_LABEL[f] ?? f))].join(", ") || "Nenhum campo enviado";

export const deviceText = (e: Pick<OpsEvent, "device">): string => e.device ?? MISSING;
export const placeText = (e: Pick<OpsEvent, "place">): string => (e.place ? `${e.place} (aproximada, pela rede)` : MISSING);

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
  [/action=save-draft/, "Rascunho salvo"],
  [/action=delete-draft/, "Rascunho descartado"],
  [/action=point-access/, "Acesso do ponto gerado"],
  [/\/api\/points\?action=register/, "Ponto cadastrado"],
  [/partner-start/, "Entrada do ponto"],
  [/session-touch/, "Sessão aberta"],
  [/session-end/, "Sessão encerrada"],
  [/register-account/, "Conta criada"],
  [/cancellation-review|ops-review/, "Revisão registrada"],
  [/company-/, "Dados do ponto alterados"],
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

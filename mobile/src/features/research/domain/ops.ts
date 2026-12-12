/** Registro de operações (GET /api/admin/ops): falhas e ações concluídas, sem dados pessoais. */
export type OpsEvent = {
  at: string;
  level: "info" | "warn" | "error";
  source: "api" | "app";
  route: string;
  method: string;
  status: number;
  durationMs: number;
  requestId: string;
  message: string | null;
};
export type OpsReport = { errors24h: number; completed24h: number; events: OpsEvent[] };

/** Nome legível do que aconteceu, pela rota. */
const ACTIONS: [RegExp, string][] = [
  [/client-error|^APP/, "Falha no app"],
  [/\/api\/alerts\?action=cancel/, "Alerta encerrado"],
  [/\/api\/alerts/, "Alerta enviado"],
  [/decide-point/, "Decisão sobre ponto"],
  [/training\/publish$|action=publish/, "Protocolo publicado"],
  [/export-link/, "Exportação gerada"],
  [/\/api\/training\?action=submit|\/api\/training\/submit/, "Formação concluída"],
  [/\/api\/training/, "Progresso na formação"],
  [/researcher-code/, "Código da equipe usado"],
  [/password-reset/, "Recuperação de senha"],
  [/email-verification/, "Confirmação de e-mail"],
  [/fieldwork|preparing/, "Coleta em campo"],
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

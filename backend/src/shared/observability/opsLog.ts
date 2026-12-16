/**
 * Rastreabilidade (registro de operações): cada chamada da API vira uma linha
 * JSON no log da Vercel; falhas e ações concluídas também ficam no Firestore
 * (opsEvents, 30 dias) para a equipe ver no painel e ser alertada.
 *
 * Privacidade: o evento leva o tipo de conta, o aparelho, a cidade aproximada e
 * os nomes dos campos enviados; nunca valores, GPS, IP, documento ou e-mail. A
 * conta só é identificada quando é da equipe ou de um ponto: a da usuária nunca.
 * A triagem registra o UID de quem revisou e o horário.
 */
export type OpsLevel = "info" | "warn" | "error";
export type OpsSource = "api" | "app";
export type OpsReviewStatus = "open" | "under_analysis" | "reviewed" | "ignored";

export type OpsProfile = "admin" | "researcher" | "company" | "user";

export type OpsEvent = {
  id?: string;
  at: number;
  level: OpsLevel;
  source: OpsSource;
  route: string;
  method: string;
  status: number;
  durationMs: number;
  requestId: string;
  message: string | null;
  /** Quem chamou. Entra com o uid; ao gravar, o da usuária é descartado. */
  actorUid?: string | null;
  actorProfile?: OpsProfile | null;
  actorName?: string | null;
  device?: string | null;
  place?: string | null;
  fields?: string[];
  reviewStatus?: OpsReviewStatus;
  reviewedBy?: string | null;
  reviewedAt?: number | null;
  reviewerName?: string | null;
};

export interface OpsSink {
  record(event: OpsEvent): Promise<void>;
  recent(limit: number): Promise<OpsEvent[]>;
}

export interface OpsReviewStore {
  updateReview(id: string, status: OpsReviewStatus, reviewerUid: string, at: number): Promise<boolean>;
}

export const OPS_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_MESSAGE = 300;

/** 5xx = erro (alerta para a equipe); 4xx = aviso (só no log); ação concluída (POST/DELETE 2xx) = registro. */
export function classify(method: string, status: number): { level: OpsLevel; persist: boolean } {
  if (status >= 500) return { level: "error", persist: true };
  if (status >= 400) return { level: "warn", persist: false };
  return { level: "info", persist: method !== "GET" && method !== "OPTIONS" && method !== "HEAD" };
}

/** Caminho e ?action=, com IDs trocados por :id (nada de parâmetros com dados). */
export function routeLabel(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname
      .split("/")
      .map((part) => (/^[A-Za-z0-9_-]{16,}$/.test(part) || /^\d{4,}$/.test(part) ? ":id" : part))
      .join("/");
    const action = u.searchParams.get("action");
    return action && /^[a-z-]{1,40}$/.test(action) ? `${path}?action=${action}` : path;
  } catch {
    return "?";
  }
}

/** Mensagem curta e sem dados pessoais: e-mails, números longos (CPF, telefone) e IDs viram "…". */
export function sanitizeMessage(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const text = raw instanceof Error ? `${raw.name}: ${raw.message}` : String(raw);
  const clean = text
    .replace(/[^\s@]+@[^\s@]+/g, "…")
    .replace(/\d[\d.\-/ ]{6,}\d/g, "…")
    .replace(/[A-Za-z0-9_-]{20,}/g, "…")
    .replace(/\s+/g, " ")
    .trim();
  return clean ? clean.slice(0, MAX_MESSAGE) : null;
}

/** Linha estruturada no log da Vercel (busca por "ops":true). */
export function writeLine(event: OpsEvent): void {
  const line = JSON.stringify({ ops: true, ...event, actorUid: undefined, at: new Date(event.at).toISOString() });
  if (event.level === "error") console.error(line);
  else if (event.level === "warn") console.warn(line);
  else console.log(line);
}

export type OpsSummary = { errors24h: number; completed24h: number; events: OpsEvent[] };

export function summarize(events: OpsEvent[], now: number): OpsSummary {
  const since = now - 24 * 60 * 60 * 1000;
  const last = events.filter((e) => e.at >= since);
  return { errors24h: last.filter((e) => e.level === "error").length, completed24h: last.filter((e) => e.level === "info").length, events };
}

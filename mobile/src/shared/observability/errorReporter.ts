import { API_URL } from "@/shared/config/env";

/**
 * Rastreabilidade no app: falhas (tela quebrada, API com erro do servidor) vão
 * para o registro de operações da equipe (POST /api/me?action=client-error).
 * Nunca manda dados pessoais: só a tela, o tipo, o status e a mensagem curta
 * (a API ainda limpa números, e-mails e IDs). Sem rede, não insiste.
 */
export type ErrorReport = { message: string; kind: "crash" | "api"; status?: number; screen?: string };

const MAX_PER_SESSION = 10;
const REPEAT_WINDOW_MS = 60_000;
let sent = 0;
const lastSent = new Map<string, number>();
let currentScreen = "/";

export const setCurrentScreen = (path: string) => {
  currentScreen = path.split("?")[0]!.slice(0, 80) || "/";
};

/** Decide se vale relatar (limite por sessão e sem repetir a mesma falha em 1 min). */
export function shouldReport(key: string, now: number): boolean {
  if (sent >= MAX_PER_SESSION) return false;
  const last = lastSent.get(key);
  if (last !== undefined && now - last < REPEAT_WINDOW_MS) return false;
  lastSent.set(key, now);
  sent++;
  return true;
}

export function resetReporter(): void {
  sent = 0;
  lastSent.clear();
}

export function reportError(report: ErrorReport): void {
  const screen = report.screen ?? currentScreen;
  const message = report.message.slice(0, 300);
  if (!shouldReport(`${report.kind}|${screen}|${report.status ?? ""}|${message}`, Date.now())) return;
  try {
    void fetch(`${API_URL}/api/me?action=client-error`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, kind: report.kind, status: report.status, screen }),
    }).catch(() => undefined);
  } catch {
    // Relatar nunca pode quebrar o app.
  }
}

const describe = (e: unknown): string => (e instanceof Error ? `${e.name}: ${e.message}` : String(e));

let installed = false;
/** Erros não tratados (tela que quebrou, promessa rejeitada): relata e segue o tratamento padrão. */
export function installGlobalErrorReporting(): void {
  if (installed) return;
  installed = true;
  const g = globalThis as unknown as {
    ErrorUtils?: { getGlobalHandler(): (e: unknown, fatal?: boolean) => void; setGlobalHandler(h: (e: unknown, fatal?: boolean) => void): void };
    addEventListener?: (type: string, fn: (ev: { error?: unknown; reason?: unknown; message?: string }) => void) => void;
  };
  if (g.ErrorUtils) {
    const previous = g.ErrorUtils.getGlobalHandler();
    g.ErrorUtils.setGlobalHandler((e, fatal) => {
      reportError({ kind: "crash", message: `${fatal ? "[fatal] " : ""}${describe(e)}` });
      previous(e, fatal);
    });
  } else if (typeof g.addEventListener === "function") {
    g.addEventListener("error", (ev) => reportError({ kind: "crash", message: describe(ev.error ?? ev.message) }));
    g.addEventListener("unhandledrejection", (ev) => reportError({ kind: "crash", message: `[promessa] ${describe(ev.reason)}` }));
  }
}

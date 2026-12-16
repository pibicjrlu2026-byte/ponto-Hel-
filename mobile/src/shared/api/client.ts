import { API_URL } from "@/shared/config/env";
import { getFirebase } from "@/shared/firebase/client";
import { reportError } from "@/shared/observability/errorReporter";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Código do problema, quando a API manda um. */
    readonly code?: string,
  ) {
    super(message);
  }
}

/** Status 0: a requisição nem chegou ao servidor (sem rede ou tempo esgotado). */
export const NETWORK_ERROR_STATUS = 0;
export const DEFAULT_TIMEOUT_MS = 10_000;
const NO_CONTENT = 204;

type RequestOptions = { method?: "GET" | "POST" | "DELETE"; body?: unknown; auth?: boolean; timeoutMs?: number; idempotencyKey?: string };

async function authHeader(): Promise<Record<string, string>> {
  const user = getFirebase().auth.currentUser;
  if (!user) throw new ApiError(401, "Sem login");
  return { Authorization: `Bearer ${await user.getIdToken()}` };
}

/** Chamada JSON à API do Ponto Helô (backend/ na Vercel), com token do Firebase quando `auth`. */
export async function apiRequest<T>(path: string, { method = "GET", body, auth = false, timeoutMs = DEFAULT_TIMEOUT_MS, idempotencyKey }: RequestOptions = {}): Promise<T> {
  const headers = { "Content-Type": "application/json", ...(auth ? await authHeader() : {}), ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      signal: controller.signal,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const json = res.status === NO_CONTENT ? null : await res.json().catch(() => null);
    if (!res.ok) {
      const title = (json as { title?: string } | null)?.title ?? `HTTP ${res.status}`;
      // Falha do servidor: fica no registro da equipe (com o X-Request-Id para cruzar com o log da API).
      if (res.status >= 500) reportError({ kind: "api", status: res.status, message: `${method} ${path.split("?")[0]}${path.includes("action=") ? ` (${new URLSearchParams(path.split("?")[1]).get("action")})` : ""}: ${title} [${res.headers?.get?.("x-request-id") ?? "-"}]` });
      const code = (json as { code?: unknown } | null)?.code;
      throw new ApiError(res.status, title, typeof code === "string" ? code : undefined);
    }
    return json as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(NETWORK_ERROR_STATUS, "Sem conexão com o servidor");
  } finally {
    clearTimeout(timer);
  }
}

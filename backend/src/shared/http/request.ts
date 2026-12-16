import { noteFields } from "../observability/requestAudit.js";
import { HttpError } from "./httpError.js";

export const DEFAULT_MAX_BODY_BYTES = 64 * 1024;

/** Lê o corpo JSON com limite de tamanho; corpo grande ou malformado vira 400. */
export async function readJsonBody(request: Request, maxBytes = DEFAULT_MAX_BODY_BYTES): Promise<unknown> {
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(400, "JSON inválido");
  try {
    const body: unknown = JSON.parse(text);
    noteFields(request, body);
    return body;
  } catch {
    throw new HttpError(400, "JSON inválido");
  }
}

/** Ações sem parâmetros (excluir conta, limpar histórico) podem vir sem corpo: vale {}. */
export async function readOptionalJsonBody(request: Request): Promise<Record<string, unknown>> {
  if (!(await request.clone().text()).trim()) return {};
  return ((await readJsonBody(request)) ?? {}) as Record<string, unknown>;
}

/** IP de quem chamou. Na Vercel o primeiro item de x-forwarded-for é o cliente. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "desconhecido";
}

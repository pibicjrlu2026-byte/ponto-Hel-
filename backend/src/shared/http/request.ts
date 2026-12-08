import { HttpError } from "./httpError.js";

export const DEFAULT_MAX_BODY_BYTES = 64 * 1024;

/** Lê o corpo JSON com limite de tamanho; corpo grande ou malformado vira 400. */
export async function readJsonBody(request: Request, maxBytes = DEFAULT_MAX_BODY_BYTES): Promise<unknown> {
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(400, "JSON inválido");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "JSON inválido");
  }
}

/** IP de quem chamou. Na Vercel o primeiro item de x-forwarded-for é o cliente. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "desconhecido";
}

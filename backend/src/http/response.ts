import { createHash } from "node:crypto";

export function json(body: unknown, init: { status?: number; cache?: string; request?: Request } = {}): Response {
  const text = JSON.stringify(body);
  const headers: Record<string, string> = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": init.cache ?? "no-store" };
  if (init.cache) {
    const etag = `"${createHash("sha1").update(text).digest("base64url")}"`;
    headers.ETag = etag;
    if (init.request?.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
  }
  return new Response(text, { status: init.status ?? 200, headers });
}

/** Erro em application/problem+json (RFC 9457), sem detalhes internos. */
export function problem(status: number, title: string, extra: Record<string, unknown> = {}): Response {
  return new Response(JSON.stringify({ type: "about:blank", title, status, ...extra }), {
    status,
    headers: { "Content-Type": "application/problem+json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: { "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS", "Access-Control-Max-Age": "86400" } });
}

/** Lê JSON com limite de 64 KB. */
export async function readJson(request: Request, maxBytes = 64 * 1024): Promise<unknown> {
  const text = await request.text();
  if (text.length > maxBytes) throw new Error("too_large");
  return JSON.parse(text);
}

export const PUBLIC_CACHE = "public, max-age=30, s-maxage=60, stale-while-revalidate=300";

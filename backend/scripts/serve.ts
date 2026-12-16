/**
 * Servidor local só para a varredura OWASP ZAP no CI (issues #65 e #118). Roda
 * as mesmas funções de api/, serve a página pública de public/ e aplica os
 * cabeçalhos do vercel.json por rota, para o ZAP olhar a configuração real.
 * Sem conta de serviço: só as rotas públicas.
 * Uso: npx tsx scripts/serve.ts  (porta 3000)
 */
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { problem } from "../src/shared/http/response.js";
import { headersFor, type VercelHeaderRule } from "./vercelHeaders.js";

type Handler = (req: Request) => Promise<Response> | Response;
type Module = Partial<Record<"GET" | "POST" | "DELETE" | "OPTIONS", Handler>>;

const ROUTES: Record<string, () => Promise<Module>> = {
  "/api/health": () => import("../api/health.js"),
  "/api/points": () => import("../api/points/index.js"),
  "/api/route": () => import("../api/route.js"),
  "/api/me": () => import("../api/me.js"),
};

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")) as { headers: VercelHeaderRule[] };
const publicDir = fileURLToPath(new URL("../public/", import.meta.url));

/** Arquivo de public/ como a Vercel serviria (/ → index.html), sem sair da pasta. */
async function staticFile(rawPath: string): Promise<Response | null> {
  let pathname: string;
  try {
    pathname = decodeURIComponent(rawPath);
  } catch {
    return null; // %-codificação inválida
  }
  const file = resolve(publicDir, `.${pathname.endsWith("/") ? `${pathname}index.html` : pathname}`);
  const type = MIME[extname(file)];
  if (!file.startsWith(publicDir.endsWith(sep) ? publicDir : publicDir + sep) || !type) return null;
  try {
    return new Response(await readFile(file), { headers: { "Content-Type": type } });
  } catch {
    return null;
  }
}

const port = Number(process.env.PORT ?? 3000);
createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  let response: Response | null = null;
  const load = ROUTES[url.pathname];
  if (load) {
    const handler = (await load())[(req.method ?? "GET") as keyof Module];
    const body = chunks.length && req.method !== "GET" ? Buffer.concat(chunks) : undefined;
    if (handler) response = await handler(new Request(url, { method: req.method, headers: req.headers as Record<string, string>, body }));
  } else if (!url.pathname.startsWith("/api/") && (req.method === "GET" || req.method === "HEAD")) {
    response = await staticFile(url.pathname);
    // Como a Vercel: endereço sem arquivo mostra public/404.html com status 404.
    if (!response) {
      const page = await staticFile("/404.html");
      if (page) response = new Response(page.body, { status: 404, headers: page.headers });
    }
  }
  response ??= problem(404, "Não encontrado");
  const headers: Record<string, string> = {};
  response.headers.forEach((v, k) => (headers[k] = v));
  Object.assign(headers, headersFor(vercel.headers, url.pathname));
  res.writeHead(response.status, headers);
  res.end(req.method === "HEAD" ? undefined : Buffer.from(await response.arrayBuffer()));
}).listen(port, "127.0.0.1", () => console.log(`API e página local em http://127.0.0.1:${port}`));

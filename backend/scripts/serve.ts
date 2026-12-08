/**
 * Servidor local só para a varredura OWASP ZAP no CI (issue #65). Roda as
 * mesmas funções de api/ e aplica os cabeçalhos do vercel.json, para o ZAP
 * olhar a configuração real. Sem conta de serviço: só as rotas públicas.
 * Uso: npx tsx scripts/serve.ts  (porta 3000)
 */
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

type Handler = (req: Request) => Promise<Response> | Response;
type Module = Partial<Record<"GET" | "POST" | "DELETE" | "OPTIONS", Handler>>;

const ROUTES: Record<string, () => Promise<Module>> = {
  "/api/health": () => import("../api/health.js"),
  "/api/points": () => import("../api/points/index.js"),
  "/api/route": () => import("../api/route.js"),
  "/api/me": () => import("../api/me.js"),
};

const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")) as { headers: { headers: { key: string; value: string }[] }[] };
const extraHeaders = vercel.headers.flatMap((h) => h.headers);

const port = Number(process.env.PORT ?? 3000);
createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  let response: Response;
  const load = ROUTES[url.pathname];
  const mod = load ? await load() : null;
  const handler = mod?.[(req.method ?? "GET") as keyof Module];
  if (!handler) {
    response = new Response(JSON.stringify({ type: "about:blank", title: "Não encontrado", status: 404 }), {
      status: 404,
      headers: { "Content-Type": "application/problem+json; charset=utf-8", "Cache-Control": "no-store" },
    });
  } else {
    const body = chunks.length && req.method !== "GET" ? Buffer.concat(chunks) : undefined;
    response = await handler(new Request(url, { method: req.method, headers: req.headers as Record<string, string>, body }));
  }
  const headers: Record<string, string> = {};
  response.headers.forEach((v, k) => (headers[k] = v));
  for (const h of extraHeaders) headers[h.key] = h.value;
  res.writeHead(response.status, headers);
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, "127.0.0.1", () => console.log(`API local em http://127.0.0.1:${port}`));

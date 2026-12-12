import { serverServices } from "../src/app/container.js";
import { endpoint } from "../src/app/endpoint.js";
import { rateLimiterFor } from "../src/app/rateLimits.js";
import { parseUsage } from "../src/modules/insights/useCases.js";
import { adminApp } from "../src/shared/firebase/adminApp.js";
import { HttpError } from "../src/shared/http/httpError.js";
import { enforceRateLimit } from "../src/shared/http/rateLimit.js";
import { clientIp, readJsonBody } from "../src/shared/http/request.js";
import { json, preflight } from "../src/shared/http/response.js";
import { latestApk } from "../src/shared/release/latestRelease.js";
import { territories } from "../src/shared/territory/config.js";

/** O corpo só tem o nome do evento e o território. */
const MAX_BODY_BYTES = 1024;

/** HEAD /api/health: o selo "API online" do README (shields.io) confere com HEAD. */
export function HEAD(): Response {
  return new Response(null, { status: 200, headers: { "Cache-Control": "no-store" } });
}

/**
 * GET /api/version (reescrito para cá): última versão do APK publicada, para o
 * app avisar "atualização pendente". Sem login; cache curto na borda.
 */
async function version(): Promise<Response> {
  return json({ apk: await latestApk() }, { cache: "public, max-age=60, s-maxage=300" });
}

export async function GET(request: Request): Promise<Response> {
  if (new URL(request.url).searchParams.get("action") === "version") return version();
  return json({ ok: true, service: "ponto-helo-api", serverFeatures: adminApp() !== null, time: new Date().toISOString() });
}

/**
 * POST /api/usage { evento: "mapa_aberto" | "rota_iniciada", territorio } (reescrito
 * pelo vercel.json para cá, pelo limite de 12 funções). Contagem anônima de uso
 * (issue #116): sem login, sem uid, sem IP gravado; só +1 no contador do dia.
 */
export const POST = endpoint(async (request) => {
  if (new URL(request.url).searchParams.get("action") !== "usage") throw new HttpError(404, "Rota não encontrada");
  await enforceRateLimit(rateLimiterFor("usage"), clientIp(request));
  const usage = parseUsage(await readJsonBody(request, MAX_BODY_BYTES), territories);
  if (!usage) throw new HttpError(422, "Evento desconhecido");
  // Sem a conta de serviço não há onde contar; o app não precisa saber.
  await serverServices()?.recordUsage.execute(usage);
  return new Response(null, { status: 204 });
}, "Não foi possível registrar agora");

export const OPTIONS = preflight;

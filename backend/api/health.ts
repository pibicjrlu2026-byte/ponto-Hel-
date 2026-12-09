import { serverServices } from "../src/app/container.js";
import { endpoint } from "../src/app/endpoint.js";
import { rateLimiterFor } from "../src/app/rateLimits.js";
import { parseUsage } from "../src/modules/insights/useCases.js";
import { adminApp } from "../src/shared/firebase/adminApp.js";
import { HttpError } from "../src/shared/http/httpError.js";
import { enforceRateLimit } from "../src/shared/http/rateLimit.js";
import { clientIp, readJsonBody } from "../src/shared/http/request.js";
import { json, preflight } from "../src/shared/http/response.js";
import { territories } from "../src/shared/territory/config.js";

/** O corpo só tem o nome do evento e o território. */
const MAX_BODY_BYTES = 1024;

export function GET(): Response {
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

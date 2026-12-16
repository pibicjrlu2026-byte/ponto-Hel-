import { publicServices } from "../src/app/container.js";
import { endpoint } from "../src/app/endpoint.js";
import { rateLimiterFor } from "../src/app/rateLimits.js";
import { parseRouteRequest } from "../src/modules/route/route.js";
import { HttpError } from "../src/shared/http/httpError.js";
import { enforceRateLimit } from "../src/shared/http/rateLimit.js";
import { clientIp, readJsonBody } from "../src/shared/http/request.js";
import { json, preflight } from "../src/shared/http/response.js";

/** O corpo só tem dois pares de coordenadas. */
const MAX_BODY_BYTES = 4 * 1024;

/**
 * POST /api/route  { from: {lat, lng}, to: {lat, lng} }
 * Rota a pé até o ponto, sem login. A posição vai no corpo (não na URL) e
 * nada é gravado (só um cache de 10 minutos na memória, sem dizer de quem é).
 */
export const POST = endpoint(async (request) => {
  await enforceRateLimit(rateLimiterFor("route"), clientIp(request));
  const route = parseRouteRequest(await readJsonBody(request, MAX_BODY_BYTES));
  if (!route) throw new HttpError(422, "from e to precisam de lat e lng válidos");
  return json(await publicServices().planRoute.execute(route.from, route.to));
}, "Não foi possível calcular a rota agora");

export const OPTIONS = preflight;

import { publicServices } from "../../src/app/container.js";
import { endpoint } from "../../src/app/endpoint.js";
import { HttpError } from "../../src/shared/http/httpError.js";
import { clampInt, parseCoordsQuery } from "../../src/shared/http/query.js";
import { json, preflight, PUBLIC_CACHE } from "../../src/shared/http/response.js";

const RADIUS_KM = { min: 1, max: 200, fallback: 10 };
const LIMIT = { min: 1, max: 200, fallback: 50 };

/**
 * GET /api/points?lat=-9.56&lng=-35.78&raio_km=5&limite=20
 * Pontos aprovados, sem login (issue #70). Com lat/lng: ordenados por distância.
 */
export const GET = endpoint(async (request) => {
  const params = new URL(request.url).searchParams;
  const from = parseCoordsQuery(params);
  if ((params.has("lat") || params.has("lng")) && !from) throw new HttpError(422, "lat e lng inválidos");
  const radiusKm = params.has("raio_km") ? clampInt(params.get("raio_km"), RADIUS_KM.min, RADIUS_KM.max, RADIUS_KM.fallback) : null;
  const limit = clampInt(params.get("limite"), LIMIT.min, LIMIT.max, LIMIT.fallback);
  const points = await publicServices().listPoints.execute({ from, radiusKm, limit });
  return json({ points }, { cache: PUBLIC_CACHE, request });
}, "Não foi possível consultar os pontos agora");

export const OPTIONS = preflight;

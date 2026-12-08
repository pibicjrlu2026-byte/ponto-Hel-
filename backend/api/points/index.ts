import { clampInt, parseCoords } from "../../src/domain/geo.js";
import { publicServices } from "../../src/http/container.js";
import { json, preflight, problem, PUBLIC_CACHE } from "../../src/http/response.js";

/**
 * GET /api/points?lat=-9.56&lng=-35.78&raio_km=5&limite=20
 * Pontos aprovados, sem login (issue #70). Com lat/lng: ordenados por distância.
 */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const from = parseCoords(params);
  if ((params.has("lat") || params.has("lng")) && !from) return problem(422, "lat e lng inválidos");
  const radiusKm = params.has("raio_km") ? clampInt(params.get("raio_km"), 1, 200, 10) : null;
  try {
    const points = await publicServices().listPoints.execute(from, radiusKm, clampInt(params.get("limite"), 1, 200, 50));
    return json({ points }, { cache: PUBLIC_CACHE, request });
  } catch {
    return problem(503, "Não foi possível consultar os pontos agora");
  }
}

export const OPTIONS = preflight;

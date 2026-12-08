import { parseRouteRequest } from "../src/domain/route.js";
import { publicServices } from "../src/http/container.js";
import { json, preflight, problem, readJson } from "../src/http/response.js";
import { RouteError } from "../src/services/route.js";

/**
 * POST /api/route  { from: {lat, lng}, to: {lat, lng} }
 * Rota a pé até o ponto, sem login. A posição vai no corpo (não na URL) e
 * nada é guardado.
 */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await readJson(request, 4 * 1024);
  } catch {
    return problem(400, "JSON inválido");
  }
  const req = parseRouteRequest(body);
  if (!req) return problem(422, "from e to precisam de lat e lng válidos");
  try {
    return json(await publicServices().planRoute.execute(req.from, req.to));
  } catch (e) {
    if (e instanceof RouteError) return problem(422, "O ponto está longe demais para uma rota a pé");
    return problem(503, "Não foi possível calcular a rota agora");
  }
}

export const OPTIONS = preflight;

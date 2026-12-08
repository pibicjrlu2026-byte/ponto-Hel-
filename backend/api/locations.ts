import { verifyIdToken } from "../src/http/auth.js";
import { privateServices } from "../src/http/container.js";
import { json, preflight, problem, readJson } from "../src/http/response.js";

/**
 * POST /api/locations { fixes: [{ lat, lng, accuracy, recordedAt }] }
 * Lote de até 50 leituras (o app junta por deslocamento mínimo e tempo). O
 * servidor descarta leituras do futuro, antigas, imprecisas ou com salto impossível.
 */
export async function POST(request: Request): Promise<Response> {
  const auth = await verifyIdToken(request);
  if (!auth) return problem(401, "Login necessário");
  const s = privateServices();
  if (!s) return problem(503, "Serviço não configurado", { configured: false });
  let body: unknown;
  try {
    body = await readJson(request);
  } catch {
    return problem(400, "JSON inválido");
  }
  const fixes = (body as { fixes?: unknown }).fixes;
  if (!Array.isArray(fixes) || fixes.length === 0) return problem(422, "fixes deve ser uma lista não vazia");
  return json(await s.ingest.execute(auth.uid, fixes));
}

export const OPTIONS = preflight;

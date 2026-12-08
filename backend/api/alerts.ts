import { waitUntil } from "@vercel/functions";
import { isValidKey } from "../src/domain/alerts.js";
import { parseFix } from "../src/domain/location.js";
import { verifyIdToken } from "../src/http/auth.js";
import { privateServices } from "../src/http/container.js";
import { json, preflight, problem, readJson } from "../src/http/response.js";
import { AlertError } from "../src/services/alerts.js";

/**
 * POST /api/alerts { key, fix: { lat, lng, accuracy, recordedAt }, contacts?: true, nearestPoint?: true }
 * Pedido de ajuda validado no servidor. As notificações saem depois da
 * resposta (waitUntil), sem atrasar quem pede ajuda.
 */
export async function POST(request: Request): Promise<Response> {
  const auth = await verifyIdToken(request);
  if (!auth) return problem(401, "Login necessário");
  const s = privateServices();
  if (!s) return problem(503, "Serviço não configurado", { configured: false });
  let body: Record<string, unknown>;
  try {
    body = (await readJson(request)) as Record<string, unknown>;
  } catch {
    return problem(400, "JSON inválido");
  }
  const fix = parseFix(body.fix);
  if (!isValidKey(body.key) || !fix) return problem(422, "key ou fix inválidos");
  try {
    const result = await s.createAlerts.execute({
      uid: auth.uid,
      key: body.key,
      fix,
      includeContacts: body.contacts !== false,
      includeNearestPoint: body.nearestPoint !== false,
    });
    if (result.created.length) waitUntil(s.dispatch.execute(result.created).catch(() => undefined));
    return json({ sent: result.created.length, repeated: result.repeated, nearestPointId: result.nearestPointId }, { status: 201 });
  } catch (e) {
    if (e instanceof AlertError) return problem(e.status, e.message);
    return problem(503, "Não foi possível registrar o alerta agora");
  }
}

export const OPTIONS = preflight;

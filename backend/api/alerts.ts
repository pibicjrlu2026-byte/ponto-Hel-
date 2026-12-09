import { waitUntil } from "@vercel/functions";
import { authorize } from "../src/app/authorize.js";
import { requireServerServices } from "../src/app/container.js";
import { endpoint } from "../src/app/endpoint.js";
import { logUnexpectedError } from "../src/app/errorMapper.js";
import { isValidAlertKey } from "../src/modules/alerts/alert.js";
import { parseFix } from "../src/modules/locations/fix.js";
import { isValidPointId } from "../src/modules/points/point.js";
import { HttpError } from "../src/shared/http/httpError.js";
import { readJsonBody } from "../src/shared/http/request.js";
import { json, preflight } from "../src/shared/http/response.js";

type AlertBody = { key?: unknown; fix?: unknown; contacts?: unknown; nearestPoint?: unknown; destinationPointId?: unknown };

/**
 * POST /api/alerts { key, fix: { lat, lng, accuracy, recordedAt }, contacts?: true, nearestPoint?: true, destinationPointId? }
 * destinationPointId: ponto para onde a pessoa está indo no modo GPS (recebe o alerta no lugar do mais próximo).
 * Pedido de ajuda validado no servidor. As notificações saem depois da
 * resposta (waitUntil), sem atrasar quem pede ajuda.
 */
export const POST = endpoint(async (request) => {
  if (new URL(request.url).searchParams.get("action") === "cancel") return cancel(request);
  const uid = await authorize(request, "alerts");
  const services = requireServerServices();
  const body = ((await readJsonBody(request)) ?? {}) as AlertBody;
  const fix = parseFix(body.fix);
  if (!isValidAlertKey(body.key) || !fix) throw new HttpError(422, "key ou fix inválidos");

  const result = await services.createAlerts.execute({
    uid,
    key: body.key,
    fix,
    includeContacts: body.contacts !== false,
    includeNearestPoint: body.nearestPoint !== false,
    destinationPointId: typeof body.destinationPointId === "string" && isValidPointId(body.destinationPointId) ? body.destinationPointId : null,
  });
  if (result.created.length) {
    waitUntil(services.dispatchNotifications.execute(result.created).catch((e) => logUnexpectedError(e)));
  }
  // nearestPointId fica para apps antigos; é o mesmo ponto de pointId.
  return json({ sent: result.created.length, repeated: result.repeated, pointId: result.pointId, nearestPointId: result.pointId }, { status: 201 });
}, "Não foi possível registrar o alerta agora");

/**
 * POST /api/alerts?action=cancel { key? }: ela encerra os próprios alertas
 * (issue #146). Com key, só os daquele pedido; sem key, todos os abertos.
 */
async function cancel(request: Request): Promise<Response> {
  const uid = await authorize(request, "alerts");
  const body = ((await readJsonBody(request)) ?? {}) as { key?: unknown };
  if (body.key !== undefined && !isValidAlertKey(body.key)) throw new HttpError(422, "key inválida");
  const result = await requireServerServices().cancelAlerts.execute(uid, body.key ?? null);
  return json(result);
}

/**
 * GET /api/alerts?action=history (ou /api/alerts/history): os pedidos de ajuda
 * que ela enviou, com o andamento e a avaliação do atendimento (issue #185).
 * { requests: [{ key, createdAtMs, state, cancelledBySender, contacts, point }] }
 */
export const GET = endpoint(async (request) => {
  if (new URL(request.url).searchParams.get("action") !== "history") throw new HttpError(404, "Ação desconhecida");
  const uid = await authorize(request, "alertHistory");
  return json({ requests: await requireServerServices().listSentAlerts.execute(uid) });
}, "Não foi possível carregar o histórico agora");

export const OPTIONS = preflight;

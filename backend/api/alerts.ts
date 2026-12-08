import { waitUntil } from "@vercel/functions";
import { authorize } from "../src/app/authorize.js";
import { requireServerServices } from "../src/app/container.js";
import { endpoint } from "../src/app/endpoint.js";
import { logUnexpectedError } from "../src/app/errorMapper.js";
import { isValidAlertKey } from "../src/modules/alerts/alert.js";
import { parseFix } from "../src/modules/locations/fix.js";
import { HttpError } from "../src/shared/http/httpError.js";
import { readJsonBody } from "../src/shared/http/request.js";
import { json, preflight } from "../src/shared/http/response.js";

type AlertBody = { key?: unknown; fix?: unknown; contacts?: unknown; nearestPoint?: unknown };

/**
 * POST /api/alerts { key, fix: { lat, lng, accuracy, recordedAt }, contacts?: true, nearestPoint?: true }
 * Pedido de ajuda validado no servidor. As notificações saem depois da
 * resposta (waitUntil), sem atrasar quem pede ajuda.
 */
export const POST = endpoint(async (request) => {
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
  });
  if (result.created.length) {
    waitUntil(services.dispatchNotifications.execute(result.created).catch((e) => logUnexpectedError(e)));
  }
  return json({ sent: result.created.length, repeated: result.repeated, nearestPointId: result.nearestPointId }, { status: 201 });
}, "Não foi possível registrar o alerta agora");

export const OPTIONS = preflight;

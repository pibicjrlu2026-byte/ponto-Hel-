import { authorize } from "../src/app/authorize.js";
import { requireServerServices } from "../src/app/container.js";
import { endpoint } from "../src/app/endpoint.js";
import { HttpError } from "../src/shared/http/httpError.js";
import { readJsonBody } from "../src/shared/http/request.js";
import { json, preflight } from "../src/shared/http/response.js";

/**
 * POST /api/locations { fixes: [{ lat, lng, accuracy, recordedAt }] }
 * Lote de até 50 leituras (o app junta por deslocamento mínimo e tempo). O
 * servidor descarta leituras do futuro, antigas, imprecisas ou com salto impossível.
 */
export const POST = endpoint(async (request) => {
  const uid = await authorize(request, "locations");
  const services = requireServerServices();
  const { fixes } = ((await readJsonBody(request)) ?? {}) as { fixes?: unknown };
  if (!Array.isArray(fixes) || fixes.length === 0) throw new HttpError(422, "fixes deve ser uma lista não vazia");
  return json(await services.ingestLocations.execute(uid, fixes));
});

export const OPTIONS = preflight;

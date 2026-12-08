import { authorize } from "../src/app/authorize.js";
import { requireServerServices } from "../src/app/container.js";
import { endpoint } from "../src/app/endpoint.js";
import { isValidPointId } from "../src/modules/points/point.js";
import { HttpError } from "../src/shared/http/httpError.js";
import { json, preflight } from "../src/shared/http/response.js";

/**
 * GET /api/safety-code?point={id} → { code, previousCode, previousExpiresInS, expiresInS, rotatesEveryS }
 * Código de segurança do ponto (issue #106), só para a dona do ponto e para
 * quem tem alerta aberto para ele. Sem cache.
 */
export const GET = endpoint(async (request) => {
  const uid = await authorize(request, "safetyCode");
  const pointId = new URL(request.url).searchParams.get("point") ?? "";
  if (!isValidPointId(pointId)) throw new HttpError(422, "point inválido");
  return json(await requireServerServices().getSafetyCode.execute(uid, pointId));
}, "Não foi possível consultar o código agora");

export const OPTIONS = preflight;

import { publicServices } from "../../src/app/container.js";
import { endpoint } from "../../src/app/endpoint.js";
import { isValidPointId } from "../../src/modules/points/point.js";
import { POINT_NOT_FOUND } from "../../src/modules/pointRegistry/pointErrors.js";
import { HttpError } from "../../src/shared/http/httpError.js";
import { json, preflight, PUBLIC_CACHE } from "../../src/shared/http/response.js";

const NOT_FOUND = "Ponto não encontrado";

/** GET /api/points/{id}: um ponto aprovado (para o QR code do selo, issue #70). */
export const GET = endpoint(async (request) => {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!isValidPointId(id)) throw new HttpError(404, NOT_FOUND, { code: POINT_NOT_FOUND.code });
  const point = await publicServices().getPoint.execute(id);
  if (!point) throw new HttpError(404, NOT_FOUND, { code: POINT_NOT_FOUND.code });
  return json({ point }, { cache: PUBLIC_CACHE, request });
}, "Não foi possível consultar o ponto agora");

export const OPTIONS = preflight;

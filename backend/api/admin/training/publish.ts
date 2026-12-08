import { authorize } from "../../../src/app/authorize.js";
import { requireServerServices } from "../../../src/app/container.js";
import { endpoint } from "../../../src/app/endpoint.js";
import { parseProtocolDraft } from "../../../src/modules/training/protocol.js";
import { publishResultJson } from "../../../src/modules/training/trainingJson.js";
import { HttpError } from "../../../src/shared/http/httpError.js";
import { readJsonBody } from "../../../src/shared/http/request.js";
import { json, preflight } from "../../../src/shared/http/response.js";

/** Um protocolo completo cabe com folga nisso. */
const MAX_BODY_BYTES = 256 * 1024;

/** POST /api/admin/training/publish { graceDays?, reviewNote?, modules: [...] } (só a equipe, admins/{uid}). */
export const POST = endpoint(async (request) => {
  const uid = await authorize(request, "trainingPublish");
  const services = requireServerServices();
  const draft = parseProtocolDraft(await readJsonBody(request, MAX_BODY_BYTES));
  if (!draft) throw new HttpError(422, "Protocolo fora do formato esperado");
  return json(publishResultJson(await services.publishProtocol.execute(uid, draft)), { status: 201 });
}, "Não foi possível publicar o protocolo agora");

export const OPTIONS = preflight;

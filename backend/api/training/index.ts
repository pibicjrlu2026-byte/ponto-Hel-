import { requireServerServices } from "../../src/app/container.js";
import { endpoint } from "../../src/app/endpoint.js";
import { trainingViewJson } from "../../src/modules/training/trainingJson.js";
import { requireUser } from "../../src/shared/http/auth.js";
import { json, preflight } from "../../src/shared/http/response.js";

/** GET /api/training: protocolo atual (sem gabarito) e a situação da formação do ponto de quem pede. */
export const GET = endpoint(async (request) => {
  const { uid } = await requireUser(request);
  return json(trainingViewJson(await requireServerServices().getTraining.execute(uid)));
});

export const OPTIONS = preflight;

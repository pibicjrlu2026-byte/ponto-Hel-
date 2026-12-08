import { authorize } from "../../src/app/authorize.js";
import { requireServerServices } from "../../src/app/container.js";
import { endpoint } from "../../src/app/endpoint.js";
import { readJsonBody } from "../../src/shared/http/request.js";
import { json, preflight } from "../../src/shared/http/response.js";

/** POST /api/training/check { version, moduleId, questionId, option } → { correct, answer } */
export const POST = endpoint(async (request) => {
  const uid = await authorize(request, "trainingCheck");
  const services = requireServerServices();
  const body = ((await readJsonBody(request)) ?? {}) as Record<string, unknown>;
  const result = await services.checkTrainingAnswer.execute({
    uid,
    version: body.version,
    moduleId: body.moduleId,
    questionId: body.questionId,
    option: body.option,
  });
  return json(result);
});

export const OPTIONS = preflight;

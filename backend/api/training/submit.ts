import { authorize } from "../../src/app/authorize.js";
import { requireServerServices } from "../../src/app/container.js";
import { endpoint } from "../../src/app/endpoint.js";
import { parseAnswers } from "../../src/modules/training/grading.js";
import { submitResultJson } from "../../src/modules/training/trainingJson.js";
import { HttpError } from "../../src/shared/http/httpError.js";
import { readJsonBody } from "../../src/shared/http/request.js";
import { json, preflight } from "../../src/shared/http/response.js";

/** POST /api/training/submit { version, answers: { [moduleId]: { [questionId]: índice } }, appVersion? } */
export const POST = endpoint(async (request) => {
  const uid = await authorize(request, "trainingSubmit");
  const services = requireServerServices();
  const body = ((await readJsonBody(request)) ?? {}) as { version?: unknown; answers?: unknown; appVersion?: unknown };
  const answers = parseAnswers(body.answers);
  if (!answers) throw new HttpError(422, "answers inválido");
  const result = await services.submitTraining.execute({ uid, version: body.version, answers, appVersion: body.appVersion });
  return json(submitResultJson(result));
});

export const OPTIONS = preflight;

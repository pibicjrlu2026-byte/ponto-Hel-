import { authorize } from "../../src/app/authorize.js";
import { requireServerServices } from "../../src/app/container.js";
import { endpoint } from "../../src/app/endpoint.js";
import { readJsonBody } from "../../src/shared/http/request.js";
import { json, preflight } from "../../src/shared/http/response.js";

/** POST /api/training/progress { version, moduleId?, appVersion? }: sem moduleId registra o início. */
export const POST = endpoint(async (request) => {
  const uid = await authorize(request, "trainingProgress");
  const services = requireServerServices();
  const body = ((await readJsonBody(request)) ?? {}) as { version?: unknown; moduleId?: unknown; appVersion?: unknown };
  await services.recordTrainingProgress.execute({ uid, version: body.version, moduleId: body.moduleId, appVersion: body.appVersion });
  return json({ ok: true });
});

export const OPTIONS = preflight;

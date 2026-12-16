import { authorize } from "../../src/app/authorize.js";
import { requireServerServices } from "../../src/app/container.js";
import { endpoint } from "../../src/app/endpoint.js";
import { parseAnswers } from "../../src/modules/training/grading.js";
import { submitResultJson, trainingViewJson } from "../../src/modules/training/trainingJson.js";
import { requireUser } from "../../src/shared/http/auth.js";
import { HttpError } from "../../src/shared/http/httpError.js";
import { readJsonBody } from "../../src/shared/http/request.js";
import { json, preflight } from "../../src/shared/http/response.js";

/**
 * Formação numa função só (o plano Hobby da Vercel aceita até 12 funções).
 * O vercel.json reescreve /api/training/{progress,submit,check} para cá com ?action=.
 */

/** GET /api/training: protocolos no ar (sem gabarito), a situação e o histórico da formação de quem pede. */
export const GET = endpoint(async (request) => {
  const { uid } = await requireUser(request);
  return json(trainingViewJson(await requireServerServices().getTraining.execute(uid)));
});

type Body = Record<string, unknown>;
type Action = (request: Request, body: Body) => Promise<Response>;

const ACTIONS: Record<string, Action> = {
  /** POST /api/training/progress { version, protocolId?, moduleId?, appVersion? }: sem moduleId registra o início. */
  async progress(request, body) {
    const uid = await authorize(request, "trainingProgress");
    await requireServerServices().recordTrainingProgress.execute({ uid, version: body.version, protocolId: body.protocolId, moduleId: body.moduleId, appVersion: body.appVersion });
    return json({ ok: true });
  },
  /** POST /api/training/submit { version, protocolId?, answers: { [moduleId]: { [questionId]: índice } }, appVersion? } */
  async submit(request, body) {
    const uid = await authorize(request, "trainingSubmit");
    const services = requireServerServices();
    const answers = parseAnswers(body.answers);
    if (!answers) throw new HttpError(422, "answers inválido");
    return json(submitResultJson(await services.submitTraining.execute({ uid, version: body.version, protocolId: body.protocolId, answers, appVersion: body.appVersion })));
  },
  /** POST /api/training/check { version, protocolId?, moduleId, questionId, option } → { correct, answer } */
  async check(request, body) {
    const uid = await authorize(request, "trainingCheck");
    const services = requireServerServices();
    return json(
      await services.checkTrainingAnswer.execute({ uid, version: body.version, protocolId: body.protocolId, moduleId: body.moduleId, questionId: body.questionId, option: body.option }),
    );
  },
};

export const POST = endpoint(async (request) => {
  const action = ACTIONS[new URL(request.url).searchParams.get("action") ?? ""];
  if (!action) throw new HttpError(404, "Rota não encontrada");
  return action(request, ((await readJsonBody(request)) ?? {}) as Body);
});

export const OPTIONS = preflight;

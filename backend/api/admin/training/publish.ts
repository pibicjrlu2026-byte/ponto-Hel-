import { authorize } from "../../../src/app/authorize.js";
import { requireServerServices } from "../../../src/app/container.js";
import { endpoint } from "../../../src/app/endpoint.js";
import { parseDecision } from "../../../src/modules/accreditation/decision.js";
import { decideResultJson } from "../../../src/modules/accreditation/decisionJson.js";
import { parseProtocolDraft } from "../../../src/modules/training/protocol.js";
import { publishResultJson } from "../../../src/modules/training/trainingJson.js";
import { HttpError } from "../../../src/shared/http/httpError.js";
import { readJsonBody } from "../../../src/shared/http/request.js";
import { json, preflight } from "../../../src/shared/http/response.js";

/** Um protocolo completo cabe com folga nisso. */
const MAX_BODY_BYTES = 256 * 1024;

/**
 * Funções da equipe (admins/{uid}) numa função só, pelo limite de 12 do plano
 * Hobby da Vercel. Sem ?action= publica o protocolo; o vercel.json reescreve
 * /api/admin/points/decide para cá com ?action=decide-point.
 */
const ACTIONS: Record<string, (request: Request) => Promise<Response>> = {
  /** POST /api/admin/training/publish { graceDays?, reviewNote?, modules: [...] } */
  async publish(request) {
    const uid = await authorize(request, "trainingPublish");
    const services = requireServerServices();
    const draft = parseProtocolDraft(await readJsonBody(request, MAX_BODY_BYTES));
    if (!draft) throw new HttpError(422, "Protocolo fora do formato esperado");
    return json(publishResultJson(await services.publishProtocol.execute(uid, draft)), { status: 201 });
  },
  /**
   * POST /api/admin/points/decide { pointId, status: "liberado" | "bloqueado", criteria: [ids], reason? }
   * Grava a decisão com o checklist e avisa o estabelecimento (issue #112).
   */
  async "decide-point"(request) {
    const uid = await authorize(request, "pointDecision");
    const services = requireServerServices();
    const input = parseDecision(await readJsonBody(request));
    if (!input) throw new HttpError(422, "Decisão fora do formato esperado");
    return json(decideResultJson(await services.decidePoint.execute(uid, input)), { status: 201 });
  },
};

export const POST = endpoint(async (request) => {
  const action = ACTIONS[new URL(request.url).searchParams.get("action") ?? "publish"];
  if (!action) throw new HttpError(404, "Rota não encontrada");
  return action(request);
}, "Não foi possível salvar agora");

export const OPTIONS = preflight;

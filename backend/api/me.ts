import { authorize } from "../src/app/authorize.js";
import { requireServerServices } from "../src/app/container.js";
import { endpoint } from "../src/app/endpoint.js";
import { isValidPointId } from "../src/modules/points/point.js";
import { HttpError } from "../src/shared/http/httpError.js";
import { readJsonBody } from "../src/shared/http/request.js";
import { json, preflight, problem } from "../src/shared/http/response.js";

/** GET /api/me: confere o login no servidor e devolve o perfil. */
export const GET = endpoint(async (request) => {
  const uid = await authorize(request, "me");
  const profile = await requireServerServices().getProfile.execute(uid);
  return profile ? json(profile) : problem(404, "Perfil não encontrado");
});

/**
 * Ações da conta numa função só (o plano Hobby da Vercel aceita até 12 funções).
 * O vercel.json reescreve /api/team/remove para cá com ?action=team-remove.
 */
const ACTIONS: Record<string, (request: Request, body: Record<string, unknown>) => Promise<Response>> = {
  /** POST /api/me?action=clear-history: anonimiza na hora os alertas que ela enviou (issue #147). */
  async "clear-history"(request) {
    const uid = await authorize(request, "me");
    return json(await requireServerServices().clearHistory.execute(uid));
  },
  /** POST /api/me?action=delete-account: apaga a conta e tudo ligado a ela (LGPD, issue #147). */
  async "delete-account"(request) {
    const uid = await authorize(request, "me");
    return json(await requireServerServices().deleteAccount.execute(uid));
  },
  /** POST /api/team/remove { staffUid }: a dona tira alguém da equipe (ou a pessoa sai). Recalcula o selo. */
  async "team-remove"(request, body) {
    const uid = await authorize(request, "team");
    const services = requireServerServices();
    if (typeof body.staffUid !== "string" || !isValidPointId(body.staffUid)) throw new HttpError(422, "staffUid inválido");
    await services.removeStaffMember.execute(uid, body.staffUid);
    return json({ ok: true });
  },
};

export const POST = endpoint(async (request) => {
  const action = ACTIONS[new URL(request.url).searchParams.get("action") ?? ""];
  if (!action) throw new HttpError(404, "Rota não encontrada");
  return action(request, ((await readJsonBody(request)) ?? {}) as Record<string, unknown>);
}, "Não foi possível concluir agora");

export const OPTIONS = preflight;

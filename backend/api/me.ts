import { waitUntil } from "@vercel/functions";
import { authorize, authorizeUser } from "../src/app/authorize.js";
import { requireServerServices } from "../src/app/container.js";
import { endpoint } from "../src/app/endpoint.js";
import { logUnexpectedError } from "../src/app/errorMapper.js";
import { rateLimiterFor } from "../src/app/rateLimits.js";
import { isValidCpf, loginIdFromCpf } from "../src/modules/passwordReset/recovery.js";
import { isValidPointId } from "../src/modules/points/point.js";
import { HttpError } from "../src/shared/http/httpError.js";
import { enforceRateLimit } from "../src/shared/http/rateLimit.js";
import { clientIp, readJsonBody } from "../src/shared/http/request.js";
import { json, preflight, problem } from "../src/shared/http/response.js";

/** Mesma resposta exista ou não a conta, tenha ou não e-mail de recuperação (issue #154). */
export const RESET_REQUESTED = { ok: true } as const;

/**
 * GET /api/me: confere o login no servidor e devolve o perfil.
 * GET /api/me?action=recovery-email: e-mail de recuperação mascarado ({ email: "m***@g***.com" | null }).
 */
export const GET = endpoint(async (request) => {
  if (new URL(request.url).searchParams.get("action") === "recovery-email") {
    const uid = await authorize(request, "recoveryEmail");
    return json(await requireServerServices().recoveryEmail.status(uid));
  }
  const uid = await authorize(request, "me");
  const profile = await requireServerServices().getProfile.execute(uid);
  return profile ? json(profile) : problem(404, "Perfil não encontrado");
});

/**
 * Ações da conta numa função só (o plano Hobby da Vercel aceita até 12 funções).
 * O vercel.json reescreve /api/team/remove (team-remove), /api/password-reset
 * (password-reset) e /api/password-reset/confirm (password-reset-confirm) para cá.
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
  /** POST /api/me?action=recovery-email { email }: cadastra ou troca. Pede login recente (senha digitada de novo). */
  async "recovery-email"(request, body) {
    const user = await authorizeUser(request, "recoveryEmail");
    return json(await requireServerServices().recoveryEmail.set(user.uid, user.authTimeMs, body.email));
  },
  /** POST /api/me?action=recovery-email-remove: remove o e-mail de recuperação. Pede login recente. */
  async "recovery-email-remove"(request) {
    const user = await authorizeUser(request, "recoveryEmail");
    return json(await requireServerServices().recoveryEmail.remove(user.uid, user.authTimeMs));
  },
  /**
   * POST /api/password-reset { cpf }: "Esqueceu a senha?", sem login. Responde
   * sempre 202 { ok: true }; a busca e o envio rodam depois da resposta, então
   * nem o conteúdo nem o tempo dizem se o CPF tem conta ou e-mail cadastrado.
   */
  async "password-reset"(request, body) {
    await enforceRateLimit(rateLimiterFor("passwordResetIp"), clientIp(request));
    if (typeof body.cpf !== "string" || !isValidCpf(body.cpf)) throw new HttpError(422, "CPF inválido");
    const services = requireServerServices();
    const cpf = body.cpf;
    // Limite por CPF (pelo login interno, nunca o número) sem avisar: só deixa de enviar.
    if ((await rateLimiterFor("passwordResetCpf").hit(loginIdFromCpf(cpf))).allowed) {
      waitUntil(services.requestPasswordReset.execute(cpf).catch((e) => logUnexpectedError(e)));
    }
    return json(RESET_REQUESTED, { status: 202 });
  },
  /** POST /api/password-reset/confirm { token, password }: troca a senha com o link do e-mail (uso único, 30 min). */
  async "password-reset-confirm"(request, body) {
    await enforceRateLimit(rateLimiterFor("passwordResetConfirm"), clientIp(request));
    await requireServerServices().confirmPasswordReset.execute(body.token, body.password);
    return json({ ok: true });
  },
};

export const POST = endpoint(async (request) => {
  const action = ACTIONS[new URL(request.url).searchParams.get("action") ?? ""];
  if (!action) throw new HttpError(404, "Rota não encontrada");
  return action(request, ((await readJsonBody(request)) ?? {}) as Record<string, unknown>);
}, "Não foi possível concluir agora");

export const OPTIONS = preflight;

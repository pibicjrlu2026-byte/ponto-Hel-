import { waitUntil } from "@vercel/functions";
import { authorize, authorizeUser } from "../src/app/authorize.js";
import { requireServerServices } from "../src/app/container.js";
import { verifyIdToken } from "../src/shared/http/auth.js";
import { noteActor } from "../src/shared/observability/requestAudit.js";
import { recordClientError, requestIdOf } from "../src/shared/observability/tracer.js";
import { endpoint } from "../src/app/endpoint.js";
import { logUnexpectedError } from "../src/app/errorMapper.js";
import { rateLimiterFor } from "../src/app/rateLimits.js";
import { documentKind, loginIdFromDocument } from "../src/modules/passwordReset/recovery.js";
import { HttpError } from "../src/shared/http/httpError.js";
import { enforceRateLimit } from "../src/shared/http/rateLimit.js";
import { clientIp, readOptionalJsonBody } from "../src/shared/http/request.js";
import { json, preflight, problem } from "../src/shared/http/response.js";

/** Mesma resposta exista ou não a conta, tenha ou não e-mail de recuperação (issue #154). */
export const RESET_REQUESTED = { ok: true } as const;

/**
 * GET /api/me: confere o login no servidor e devolve o perfil.
 * GET /api/me?action=recovery-email: e-mail de recuperação mascarado ({ email: "m***@g***.com" | null }).
 * GET /api/email-verification: situação da confirmação do e-mail do estabelecimento (issue #181).
 */
export const GET = endpoint(async (request) => {
  const action = new URL(request.url).searchParams.get("action");
  if (action === "email-verification") {
    const uid = await authorize(request, "emailVerification");
    return json(await requireServerServices().verificationStatus.execute(uid));
  }
  if (action === "recovery-email") {
    const uid = await authorize(request, "recoveryEmail");
    return json(await requireServerServices().recoveryEmail.status(uid));
  }
  if (action === "document") {
    const user = await authorizeUser(request, "me");
    return json(await requireServerServices().loginDocument.own(user.uid, user.email), { cache: "no-store" });
  }
  if (action === "sessions") {
    const uid = await authorize(request, "me");
    const iso = (ms: number) => new Date(ms).toISOString();
    const dates = <T extends { createdAt: number; lastSeenAt: number }>(s: T) => ({ ...s, createdAt: iso(s.createdAt), lastSeenAt: iso(s.lastSeenAt) });
    const { sessions, history } = await requireServerServices().sessions.list(uid);
    return json({ sessions: sessions.map(dates), history: history.map((s) => ({ ...dates(s), endedAt: iso(s.endedAt) })) }, { cache: "no-store" });
  }
  const uid = await authorize(request, "me");
  const profile = await requireServerServices().getProfile.execute(uid);
  return profile ? json(profile) : problem(404, "Perfil não encontrado");
});

/**
 * Ações da conta numa função só (o plano Hobby da Vercel aceita até 12 funções).
 * O vercel.json reescreve /api/password-reset (password-reset),
 * /api/password-reset/confirm (password-reset-confirm) e /api/email-verification
 * (email-verification) para cá.
 */
const ACTIONS: Record<string, (request: Request, body: Record<string, unknown>) => Promise<Response>> = {
  /** POST /api/me?action=register-account: valida identidade, dados e código opcional no servidor. */
  async "register-account"(request, body) {
    const user = await authorizeUser(request, "accountRegistration");
    const { registerAccount, loginDocument } = requireServerServices();
    const result = await registerAccount.execute(user.uid, user.email, body);
    // Se falhar, o documento é guardado no próximo login.
    await loginDocument.remember(user.uid, user.email, body.document).catch(() => undefined);
    return json(result);
  },
  /** POST /api/me?action=partner-start { consent?, passwordChanged? }: o ponto entrou no app; a senha provisória some. */
  async "partner-start"(request, body) {
    const uid = await authorize(request, "me");
    return json(await requireServerServices().pointAccess.start(uid, body));
  },
  /** POST /api/me?action=company-document { cnpj: string | null }: grava documento validado no servidor. */
  async "company-document"(request, body) {
    const user = await authorizeUser(request, "companyDocument");
    return json(await requireServerServices().updateCompanyDocument.execute(user.uid, user.email, body.cnpj));
  },
  /** POST /api/me?action=login-document { document }: guarda, cifrado, o documento com que a pessoa acabou de entrar. */
  async "login-document"(request, body) {
    const user = await authorizeUser(request, "companyDocument");
    await requireServerServices().loginDocument.remember(user.uid, user.email, body.document);
    return json({ saved: true });
  },
  /** POST /api/me?action=company-point { name, address, lat, lng, … }: cadastra, corrige ou, se já aprovado, pede a revisão da edição. */
  async "company-point"(request, body) {
    const uid = await authorize(request, "companyDocument");
    return json(await requireServerServices().savePoint.execute(uid, body));
  },
  /** POST /api/me?action=company-resubmit (apps antigos; o novo usa company-point): ponto bloqueado corrigiu os dados e volta para a análise da equipe. */
  async "company-resubmit"(request) {
    const uid = await authorize(request, "companyDocument");
    return json(await requireServerServices().resubmitPoint.execute(uid));
  },
  /**
   * POST /api/me?action=client-error { message, screen, kind: "crash" | "api", status? }:
   * o app relata uma falha (sem login também, limitado por IP). Sem dados pessoais:
   * a mensagem é limpa e cortada antes de gravar.
   */
  async "client-error"(request, body) {
    await enforceRateLimit(rateLimiterFor("clientError"), clientIp(request));
    const user = await verifyIdToken(request);
    if (user) noteActor(request, user.uid);
    recordClientError(body, requestIdOf(request), request);
    return json({ ok: true }, { status: 202 });
  },
  /** POST /api/me?action=researcher-code { code }: identifica o tipo e concede o acesso do convite. */
  async "researcher-code"(request, body) {
    const uid = await authorize(request, "researcherCode");
    return json(await requireServerServices().redeemInvite.execute(uid, body.code));
  },
  /** POST /api/me?action=session-touch { id, label }: registra o aparelho; active=false se foi encerrado. */
  async "session-touch"(request, body) {
    const uid = await authorize(request, "me");
    return json(await requireServerServices().sessions.touch(uid, body.id, body.label));
  },
  /** POST /api/me?action=session-end { id }: encerra um aparelho. */
  async "session-end"(request, body) {
    const uid = await authorize(request, "me");
    await requireServerServices().sessions.end(uid, body.id);
    return json({ ended: true });
  },
  /** POST /api/me?action=session-end-all: encerra todos e invalida os logins abertos. */
  async "session-end-all"(request) {
    const uid = await authorize(request, "me");
    await requireServerServices().sessions.endAll(uid);
    return json({ ended: true });
  },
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
  /**
   * POST /api/email-verification { action: "send", email } | { action: "confirm", code }:
   * código de 6 números para o e-mail do estabelecimento (15 min, 5 tentativas).
   * Sem SMTP configurado, "send" responde 503 com o texto que o app mostra.
   */
  async "email-verification"(request, body) {
    const user = await authorizeUser(request, "emailVerification");
    const services = requireServerServices();
    if (body.action === "send") {
      await enforceRateLimit(rateLimiterFor("emailVerificationSend"), user.uid);
      return json(await services.sendVerificationCode.execute(user.uid, user.authTimeMs, body.email));
    }
    if (body.action === "confirm") return json(await services.confirmVerificationCode.execute(user.uid, body.code));
    throw new HttpError(422, "Ação inválida");
  },
  /** POST /api/me?action=recovery-email { email }: cadastra ou troca. Pede login recente (senha digitada de novo). Estabelecimento: 409, troca pelo código. */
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
   * POST /api/password-reset { document } (CPF ou CNPJ; apps antigos mandam { cpf }):
   * "Esqueceu a senha?", sem login. Responde sempre 202 { ok: true }; a busca e
   * o envio rodam depois da resposta, então nem o conteúdo nem o tempo dizem se
   * o documento tem conta ou e-mail cadastrado.
   */
  async "password-reset"(request, body) {
    await enforceRateLimit(rateLimiterFor("passwordResetIp"), clientIp(request));
    const document = body.document ?? body.cpf;
    if (typeof document !== "string" || !documentKind(document)) throw new HttpError(422, "CPF ou CNPJ inválido");
    const services = requireServerServices();
    // Limite por documento (pelo login interno, nunca o número) sem avisar: só deixa de enviar.
    if ((await rateLimiterFor("passwordResetCpf").hit(loginIdFromDocument(document))).allowed) {
      waitUntil(services.requestPasswordReset.execute(document).catch((e) => logUnexpectedError(e)));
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
  return action(request, await readOptionalJsonBody(request));
}, "Não foi possível concluir agora");

export const OPTIONS = preflight;

import { createHash } from "node:crypto";
import { authorize } from "../../../src/app/authorize.js";
import { requireServerServices } from "../../../src/app/container.js";
import { endpoint } from "../../../src/app/endpoint.js";
import { rateLimiterFor } from "../../../src/app/rateLimits.js";
import { parseDecision } from "../../../src/modules/accreditation/decision.js";
import { exportLinkSecret, parseExportRequest, verifyExportToken } from "../../../src/modules/insights/exportLink.js";
import { InsightsRejectedError } from "../../../src/modules/insights/insightsError.js";
import { decideResultJson } from "../../../src/modules/accreditation/decisionJson.js";
import { parseProtocolDraft } from "../../../src/modules/training/protocol.js";
import { publishResultJson } from "../../../src/modules/training/trainingJson.js";
import type { LibraryEntry, LibrarySummary } from "../../../src/modules/training/library.js";
import { HttpError } from "../../../src/shared/http/httpError.js";
import { summarize } from "../../../src/shared/observability/opsLog.js";
import { ReviewOpsEvent } from "../../../src/shared/observability/reviewOpsEvent.js";
import { opsReviewStore, opsSink } from "../../../src/shared/observability/tracer.js";
import { systemClock } from "../../../src/shared/clock.js";
import { enforceRateLimit } from "../../../src/shared/http/rateLimit.js";
import { readJsonBody } from "../../../src/shared/http/request.js";
import { json, preflight } from "../../../src/shared/http/response.js";

/** Um protocolo completo cabe com folga nisso. */
const MAX_BODY_BYTES = 256 * 1024;

const iso = (ms: number) => new Date(ms).toISOString();
const entryJson = (e: LibraryEntry | LibrarySummary) => ({ ...e, createdAt: iso(e.createdAt), updatedAt: iso(e.updatedAt) });
const idParam = (request: Request) => new URL(request.url).searchParams.get("id") ?? "";
const libraryBody = async (request: Request) => ((await readJsonBody(request, MAX_BODY_BYTES)) ?? {}) as Record<string, unknown>;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
function idempotencyOf(request: Request, actor: string, action: string, payload: string) {
  const key = request.headers.get("Idempotency-Key");
  if (key === null) return undefined;
  if (key.length < 8 || key.length > 128 || !/^[\x21-\x7e]+$/.test(key)) throw new HttpError(422, "Chave de idempotência inválida");
  return {
    keyId: digest(`${actor}:${action}:${key}`),
    requestFingerprint: digest(`${action}:${payload}`),
  };
}

/**
 * Funções da equipe (admins/{uid}) numa função só, pelo limite de 12 do plano
 * Hobby da Vercel. Sem ?action= publica o protocolo; o vercel.json reescreve
 * para cá /api/admin/points/decide (decide-point), /api/admin/export/link
 * (export-link), /api/admin/export (export) e /api/admin/metrics (metrics).
 */
const ACTIONS: Record<string, (request: Request) => Promise<Response>> = {
  /** POST ...?action=ops-review { eventId, status }: registra a triagem de um evento. */
  async "ops-review"(request) {
    const uid = await authorize(request, "opsLog");
    const services = requireServerServices();
    if (!(await services.isAdmin(uid))) throw new HttpError(403, "Acesso restrito à administração");
    const store = opsReviewStore();
    if (!store) throw new HttpError(503, "Serviço não configurado", { configured: false });
    const body = await libraryBody(request);
    await new ReviewOpsEvent(store, systemClock).execute(uid, body.eventId, body.status);
    return json({ updated: true });
  },
  /** POST ...?action=cancellation-review { id, status: "forwarded" | "dismissed" }: o que a administração fez com a atividade suspeita. */
  async "cancellation-review"(request) {
    const uid = await authorize(request, "userAdmin");
    const body = await libraryBody(request);
    await requireServerServices().suspiciousCancellations.review(uid, body.id, body.status);
    return json({ updated: true });
  },
  /** POST /api/admin/training/publish { reviewNote?, modules: [...] } */
  async publish(request) {
    const uid = await authorize(request, "trainingPublish");
    const services = requireServerServices();
    const draft = parseProtocolDraft(await readJsonBody(request, MAX_BODY_BYTES));
    if (!draft) throw new HttpError(422, "Protocolo fora do formato esperado");
    return json(publishResultJson(await services.publishProtocol.execute(uid, draft)), { status: 201 });
  },
  /** POST /api/admin/protocols?action=protocol-create { name, description?, copyFrom? }: novo protocolo (vazio ou cópia). */
  async "protocol-create"(request) {
    const uid = await authorize(request, "trainingPublish");
    const entry = await requireServerServices().protocolLibrary.create(uid, await libraryBody(request));
    return json({ protocol: entryJson(entry) }, { status: 201 });
  },
  /** POST ...?action=protocol-update&id= { name?, description?, draft? }: salva módulos e perguntas (rascunho). */
  async "protocol-update"(request) {
    const uid = await authorize(request, "trainingPublish");
    const entry = await requireServerServices().protocolLibrary.update(uid, idParam(request), await libraryBody(request));
    return json({ protocol: entryJson(entry) });
  },
  /** POST ...?action=protocol-delete&id=: apaga um protocolo que não está no ar. */
  async "protocol-delete"(request) {
    const uid = await authorize(request, "trainingPublish");
    await requireServerServices().protocolLibrary.remove(uid, idParam(request));
    return json({ deleted: true });
  },
  /**
   * POST ...?action=protocol-publish&id= { reviewNote?, expectedVersion? }: põe no ar ou relança como versão nova.
   * Com Idempotency-Key, reenviar o mesmo pedido devolve a versão já publicada.
   */
  async "protocol-publish"(request) {
    const uid = await authorize(request, "trainingPublish");
    const body = await libraryBody(request);
    const id = idParam(request);
    const requestId = idempotencyOf(request, uid, "protocol-publish", id)?.keyId ?? null;
    return json(publishResultJson(await requireServerServices().protocolLibrary.publish(uid, id, { reviewNote: body.reviewNote, expectedVersion: body.expectedVersion, requestId })), { status: 201 });
  },
  /** POST ...?action=protocol-retire&id=: tira do ar um protocolo adicional. */
  async "protocol-retire"(request) {
    const uid = await authorize(request, "trainingPublish");
    await requireServerServices().protocolLibrary.retire(uid, idParam(request));
    return json({ retired: true });
  },
  /** Nome antigo de protocol-publish, para os apps já instalados. */
  "protocol-default": (request) => ACTIONS["protocol-publish"]!(request),
  /**
   * POST /api/admin/points/decide { pointId, status: "liberado" | "bloqueado", criteria: [ids], reason? }
   * Grava a decisão com o checklist e avisa o estabelecimento (issue #112).
   */
  /** POST ...?action=user-update&id=uid { name?, role?, point?, admin?, researcher?, disabled?, recoveryEmail? } (só admins). */
  async "user-update"(request) {
    const uid = await authorize(request, "userAdmin");
    const { point, ...account } = (await libraryBody(request)) as Record<string, unknown>;
    const { manageUsers, pointAdmin } = requireServerServices();
    // `point` vem só dos apps já instalados; os novos usam /api/points?action=update-point.
    const fields = point === undefined ? [] : (await pointAdmin.update(uid, idParam(request), point)).map((k) => `point.${k}`);
    const changed = point !== undefined && Object.keys(account).length === 0 ? [] : await manageUsers.update(uid, idParam(request), account);
    return json({ changed: [...changed, ...fields] });
  },
  /** POST ...?action=researcher-code-issue: emite um código individual, de uso único, válido por sete dias. */
  async "researcher-code-issue"(request) {
    const uid = await authorize(request, "userAdmin");
    const idempotency = idempotencyOf(request, uid, "researcher", "");
    const issued = await requireServerServices().manageUsers.issueResearcherCode(uid, idempotency);
    const { replayed, ...body } = issued;
    return json({ ...body, expiresAt: iso(issued.expiresAt) }, { status: replayed ? 200 : 201 });
  },
  /** POST ...?action=access-code-revoke { type, id }: cancela um código ainda válido e não utilizado. */
  async "access-code-revoke"(request) {
    const uid = await authorize(request, "userAdmin");
    const body = await libraryBody(request);
    if (Object.keys(body).length !== 2 || !("type" in body) || !("id" in body)) {
      throw new HttpError(422, "Dados fora do formato esperado");
    }
    await requireServerServices().manageUsers.revokeAccessCode(uid, body.type, body.id);
    return json({ revoked: true });
  },
  /** POST ...?action=admin-invite-issue { cpf }: emite convite de administração, válido por 24 horas e de uso único. */
  async "admin-invite-issue"(request) {
    const uid = await authorize(request, "adminInviteIssue");
    const body = await libraryBody(request);
    if (typeof body.cpf !== "string" || Object.keys(body).some((key) => key !== "cpf")) {
      throw new HttpError(422, "Dados fora do formato esperado");
    }
    const cpf = body.cpf.replace(/\D/g, "");
    const idempotency = idempotencyOf(request, uid, "admin", cpf);
    const issued = await requireServerServices().manageUsers.issueAdminInvite(uid, body.cpf, idempotency);
    const { replayed, ...responseBody } = issued;
    return json({ ...responseBody, expiresAt: iso(issued.expiresAt) }, { status: replayed ? 200 : 201 });
  },
  /** POST ...?action=researcher-request&id=uid { decision: "grant" | "deny" }: processa o pedido no servidor. */
  async "researcher-request"(request) {
    const uid = await authorize(request, "userAdmin");
    const body = await libraryBody(request);
    await requireServerServices().manageUsers.resolveResearcherRequest(uid, idParam(request), body.decision);
    return json({ updated: true });
  },
  async "decide-point"(request) {
    const uid = await authorize(request, "pointDecision");
    const services = requireServerServices();
    const input = parseDecision(await readJsonBody(request));
    if (!input) throw new HttpError(422, "Decisão fora do formato esperado");
    return json(decideResultJson(await services.decidePoint.execute(uid, input)), { status: 201 });
  },
  /**
   * POST /api/admin/export/link { dataset: "pontos" | "comercios" | "alertas", format: "csv" | "geojson", territorio?, de?, ate? }
   * Link de download de 10 minutos para abrir no navegador (issue #115).
   */
  async "export-link"(request) {
    const uid = await authorize(request, "insights");
    const services = requireServerServices();
    const input = parseExportRequest(await readJsonBody(request));
    if (!input) throw new HttpError(422, "Pedido de exportação fora do formato esperado");
    const secret = exportLinkSecret();
    if (!secret) throw new HttpError(503, "Serviço não configurado", { configured: false });
    const { path, expiresAt } = await services.exportBase.link(uid, input, secret);
    return json({ path, expiresAt: new Date(expiresAt).toISOString() }, { status: 201 });
  },
};

const GET_ACTIONS: Record<string, (request: Request) => Promise<Response>> = {
  /**
   * GET /api/admin/ops: registro de operações dos últimos 30 dias (falhas da API
   * e do app, ações concluídas), com quem fez, o aparelho e a cidade aproximada. Só a administração.
   */
  async ops(request) {
    const uid = await authorize(request, "opsLog");
    const services = requireServerServices();
    if (!(await services.isAdmin(uid))) throw new HttpError(403, "Acesso restrito à administração");
    const sink = opsSink();
    if (!sink) throw new HttpError(503, "Serviço não configurado", { configured: false });
    const report = summarize(await sink.recent(150), Date.now());
    return json({
      ...report,
      events: report.events.map((e) => ({
        ...e,
        at: new Date(e.at).toISOString(),
        reviewedAt: e.reviewedAt ? new Date(e.reviewedAt).toISOString() : null,
      })),
    });
  },
  /** GET ...?action=cancellations: alertas cancelados sem justificativa, com o lugar de onde saíram (só admins; sem dizer quem pediu). */
  async cancellations(request) {
    const uid = await authorize(request, "userAdmin");
    const found = await requireServerServices().suspiciousCancellations.list(uid);
    return json({
      cancellations: found.map((c) => ({ id: c.id, pointName: c.pointName, alertAt: c.alertAt === null ? null : iso(c.alertAt), cancelledAt: iso(c.cancelledAt), place: c.place, address: c.address, review: c.review })),
    }, { cache: "no-store" });
  },
  /** GET /api/admin/training?action=protocol: protocolo atual com o gabarito (só a equipe). */
  async protocol(request) {
    const uid = await authorize(request, "insights");
    const protocol = await requireServerServices().getProtocolForStaff.execute(uid);
    return json({ protocol: protocol ? { ...protocol, publishedAt: new Date(protocol.publishedAt).toISOString() } : null });
  },
  /** GET ...?action=users&page=1&limit=5: contas paginadas com níveis e dados do ponto (só admins). */
  async users(request) {
    const uid = await authorize(request, "userAdmin");
    const params = new URL(request.url).searchParams;
    const page = Math.max(1, Math.min(100000, Number(params.get("page")) || 1));
    const limit = Math.max(1, Math.min(100, Number(params.get("limit")) || 5));
    const result = await requireServerServices().manageUsers.listPage(uid, page, limit, { role: params.get("role"), filter: params.get("filter"), search: params.get("search") });
    return json({ ...result, items: result.items.map((u) => ({ ...u, createdAt: u.createdAtMs ? iso(u.createdAtMs) : null, lastLogin: u.lastLoginMs ? iso(u.lastLoginMs) : null })) }, { cache: "no-store" });
  },
  /** GET ...?action=login-document&id=: documento da conta; CPF só com o meio visível (só admins). */
  async "login-document"(request) {
    const uid = await authorize(request, "userAdmin");
    return json(await requireServerServices().loginDocument.forAdmin(uid, new URL(request.url).searchParams.get("id")), { cache: "no-store" });
  },
  /** GET ...?action=access-codes&page=1&limit=5&type=researcher|admin&used=true|false: códigos paginados; o código em si só vem enquanto está disponível. */
  async "access-codes"(request) {
    const uid = await authorize(request, "userAdmin");
    const params = new URL(request.url).searchParams;
    const page = Math.max(1, Math.min(100000, Number(params.get("page")) || 1));
    const limit = Math.max(1, Math.min(100, Number(params.get("limit")) || 5));
    const type = params.get("type");
    const used = params.get("used");
    const result = await requireServerServices().manageUsers.listAccessCodes(uid, { page, limit, type: type === "researcher" || type === "admin" ? type : null, used: used === "true" ? true : used === "false" ? false : null });
    return json({
      ...result,
      items: result.items.map((code) => ({
        ...code,
        createdAt: iso(code.createdAt),
        expiresAt: iso(code.expiresAt),
        redeemedAt: code.redeemedAt === null ? null : iso(code.redeemedAt),
        revokedAt: code.revokedAt === null ? null : iso(code.revokedAt),
      })),
    }, { cache: "no-store" });
  },
  /** GET ...?action=companies&page=1&limit=5: lista real paginada para o painel da equipe. */
  async companies(request) {
    const uid = await authorize(request, "insights");
    if (!(await requireServerServices().isStaff(uid))) throw new HttpError(403, "Acesso restrito à equipe do projeto");
    const params = new URL(request.url).searchParams;
    const page = Math.max(1, Math.min(100000, Number(params.get("page")) || 1));
    const limit = Math.max(1, Math.min(100, Number(params.get("limit")) || 5));
    const status = params.get("status") ?? undefined;
    const result = await requireServerServices().listCompanies.execute({ page, limit, status });
    // CNPJ e telefone só para a administração; a pesquisadora usa /api/points?action=registry.
    return json((await requireServerServices().isAdmin(uid)) ? result : { ...result, items: result.items.map((c) => ({ ...c, cnpj: null, phone: "" })) }, { cache: "no-store" });
  },
  /** GET /api/admin/protocols: lista da biblioteca (o protocolo publicado entra como padrão). */
  async protocols(request) {
    const uid = await authorize(request, "insights");
    return json({ protocols: (await requireServerServices().protocolLibrary.list(uid)).map(entryJson) });
  },
  /** GET ...?action=protocol-entry&id=: protocolo da biblioteca, com módulos, perguntas e gabarito. */
  async "protocol-entry"(request) {
    const uid = await authorize(request, "insights");
    return json({ protocol: entryJson(await requireServerServices().protocolLibrary.get(uid, idParam(request))) });
  },
  /**
   * GET /api/admin/export?token=... (link do app) ou com Authorization e
   * ?dataset=&format=&territorio=&de=&ate=. Base territorial sem dados pessoais.
   */
  async export(request) {
    const params = new URL(request.url).searchParams;
    const token = params.get("token");
    let uid: string;
    let input;
    if (token) {
      const secret = exportLinkSecret();
      const payload = secret ? verifyExportToken(token, secret, Date.now()) : null;
      if (!payload) throw new InsightsRejectedError("invalid_link");
      await enforceRateLimit(rateLimiterFor("insights"), payload.uid);
      ({ uid, ...input } = payload);
    } else {
      uid = await authorize(request, "insights");
      input = parseExportRequest(Object.fromEntries(params));
      if (!input) throw new HttpError(422, "Pedido de exportação fora do formato esperado");
    }
    const file = await requireServerServices().exportBase.execute(uid, input);
    return new Response(file.body, {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": `attachment; filename="${file.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  },
  /** GET /api/admin/metrics?de=AAAA-MM-DD&ate=AAAA-MM-DD&territorio=id (issue #116). */
  async metrics(request) {
    const uid = await authorize(request, "insights");
    const params = new URL(request.url).searchParams;
    const report = await requireServerServices().getMetrics.execute(uid, { de: params.get("de"), ate: params.get("ate"), territorio: params.get("territorio") });
    return json({ ...report, generatedAt: new Date(report.generatedAt).toISOString() });
  },
};

export const POST = endpoint(async (request) => {
  const action = ACTIONS[new URL(request.url).searchParams.get("action") ?? "publish"];
  if (!action) throw new HttpError(404, "Rota não encontrada");
  return action(request);
}, "Não foi possível salvar agora");

export const GET = endpoint(async (request) => {
  const action = GET_ACTIONS[new URL(request.url).searchParams.get("action") ?? ""];
  if (!action) throw new HttpError(404, "Rota não encontrada");
  return action(request);
}, "Não foi possível consultar agora");

export const OPTIONS = preflight;

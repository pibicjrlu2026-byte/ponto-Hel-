import { authorize } from "../../src/app/authorize.js";
import { publicServices, requireServerServices } from "../../src/app/container.js";
import { endpoint } from "../../src/app/endpoint.js";
import { HttpError } from "../../src/shared/http/httpError.js";
import { clampInt, parseCoordsQuery } from "../../src/shared/http/query.js";
import { readJsonBody } from "../../src/shared/http/request.js";
import { json, preflight, PUBLIC_CACHE } from "../../src/shared/http/response.js";

const RADIUS_KM = { min: 1, max: 200, fallback: 10 };
const LIMIT = { min: 1, max: 200, fallback: 50 };

/**
 * GET /api/points?lat=-9.56&lng=-35.78&raio_km=5&limite=20
 * Pontos aprovados, sem login (issue #70). Com lat/lng: ordenados por distância.
 */
async function listApproved(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const from = parseCoordsQuery(params);
  if ((params.has("lat") || params.has("lng")) && !from) throw new HttpError(422, "lat e lng inválidos");
  const radiusKm = params.has("raio_km") ? clampInt(params.get("raio_km"), RADIUS_KM.min, RADIUS_KM.max, RADIUS_KM.fallback) : null;
  const limit = clampInt(params.get("limite"), LIMIT.min, LIMIT.max, LIMIT.fallback);
  const points = await publicServices().listPoints.execute({ from, radiusKm, limit });
  return json({ points }, { cache: PUBLIC_CACHE, request });
}

// Rotas da coleta em campo ficam aqui pelo limite de funções do plano da Vercel
// (rewrites em vercel.json): /api/points/preparing e /api/fieldwork/stages.
const GET_ACTIONS: Record<string, (request: Request) => Promise<Response>> = {
  /** GET /api/points/preparing: comércios a caminho do mapa (nome, bairro e etapa), sem login. */
  async preparing(request) {
    const shops = await requireServerServices().listPreparingShops.execute();
    return json({ shops }, { cache: PUBLIC_CACHE, request });
  },
  /** GET /api/points?action=registry&page=&limit=&scope=mine|all&filter=&search=: lista única de pontos da equipe. */
  async registry(request) {
    const uid = await authorize(request, "pointRegistry");
    const q = new URL(request.url).searchParams;
    return json(await requireServerServices().listRegistry.execute(uid, { page: Number(q.get("page")), limit: Number(q.get("limit")), scope: q.get("scope"), filter: q.get("filter"), search: q.get("search") }), { cache: "no-store" });
  },
  /** GET /api/points?action=registry-item&id=: um ponto, com quem cadastrou. */
  async "registry-item"(request) {
    const uid = await authorize(request, "pointRegistry");
    return json({ item: await requireServerServices().listRegistry.one(uid, new URL(request.url).searchParams.get("id") ?? "") }, { cache: "no-store" });
  },
  /** GET /api/points?action=registry-report&filter=&shopType=&women=: números dos gráficos (só admin). */
  async "registry-report"(request) {
    const uid = await authorize(request, "pointRegistry");
    const q = new URL(request.url).searchParams;
    return json(await requireServerServices().reportRegistry.execute(uid, { filter: q.get("filter"), shopType: q.get("shopType"), women: q.get("women") }), { cache: "no-store" });
  },
  /** GET /api/points?action=drafts: rascunhos próprios; a administração vê todos. */
  async drafts(request) {
    const uid = await authorize(request, "pointRegistry");
    return json({ drafts: await requireServerServices().pointDrafts.list(uid) }, { cache: "no-store" });
  },
  /** GET /api/points?action=first-access&id=: senha provisória, só até o primeiro login do ponto. */
  async "first-access"(request) {
    const uid = await authorize(request, "pointRegistry");
    return json({ access: await requireServerServices().pointAccess.read(uid, new URL(request.url).searchParams.get("id")) }, { cache: "no-store" });
  },
  /** GET /api/fieldwork/stages: etapa de cada comércio mapeado, para a equipe de campo. */
  async "fieldwork-stages"(request) {
    const uid = await authorize(request, "fieldwork");
    return json({ shops: await requireServerServices().listShopStages.execute(uid) });
  },
};

const POST_ACTIONS: Record<string, (request: Request) => Promise<Response>> = {
  /** POST /api/points?action=register: cadastro único de ponto, idempotente pelo id. */
  async register(request) {
    const uid = await authorize(request, "fieldwork");
    const result = await requireServerServices().registerPoint.execute(uid, await readJsonBody(request));
    return json(result, { status: result.created ? 201 : 200, cache: "no-store" });
  },
  /** POST /api/points?action=decide-visit { id, approved, reason? }: validação do cadastro (só admin). */
  async "decide-visit"(request) {
    const uid = await authorize(request, "pointDecision");
    const body = (await readJsonBody(request)) as { id?: unknown; approved?: unknown; reason?: unknown } | null;
    await requireServerServices().decideVisit.execute(uid, body?.id, body?.approved, body?.reason);
    return json({ updated: true });
  },
  /** POST /api/points?action=update-point { id, point }: a administração corrige um ponto da base (id de points/). */
  async "update-point"(request) {
    const uid = await authorize(request, "userAdmin");
    const body = (await readJsonBody(request)) as { id?: unknown; point?: unknown } | null;
    return json({ changed: await requireServerServices().pointAdmin.update(uid, body?.id, body?.point) });
  },
  /** POST /api/points?action=decide-edit { pointId, approved, requestedAt, reason? }: edição de ponto já aprovado (só admin). */
  async "decide-edit"(request) {
    const uid = await authorize(request, "pointDecision");
    await requireServerServices().decideEdit.execute(uid, await readJsonBody(request));
    return json({ updated: true });
  },
  /** POST /api/fieldwork/geocode: tenta localizar o endereço manual da visita. */
  async "fieldwork-geocode"(request) {
    await authorize(request, "fieldwork");
    return json({ coordinates: await requireServerServices().resolveLocation.execute(await readJsonBody(request)) });
  },
  /** POST /api/points?action=save-draft { id, step, form, position }: cadastro começado. */
  async "save-draft"(request) {
    const uid = await authorize(request, "pointRegistry");
    await requireServerServices().pointDrafts.save(uid, await readJsonBody(request));
    return json({ saved: true });
  },
  /** POST /api/points?action=delete-draft { id }. */
  async "delete-draft"(request) {
    const uid = await authorize(request, "pointRegistry");
    await requireServerServices().pointDrafts.remove(uid, ((await readJsonBody(request)) as { id?: unknown } | null)?.id);
    return json({ deleted: true });
  },
  /** POST /api/points?action=point-access { id, document }: cria a conta de um cadastro que ficou sem documento. */
  async "point-access"(request) {
    const uid = await authorize(request, "fieldwork");
    const body = (await readJsonBody(request)) as { id?: unknown; document?: unknown } | null;
    return json({ access: await requireServerServices().pointAccess.issue(uid, body?.id, body?.document) }, { cache: "no-store" });
  },
};

const action = (request: Request) => new URL(request.url).searchParams.get("action");

export const GET = endpoint(async (request) => {
  const name = action(request);
  if (name === null) return listApproved(request);
  const handler = GET_ACTIONS[name];
  if (!handler) throw new HttpError(404, "Rota não encontrada");
  return handler(request);
}, "Não foi possível consultar os pontos agora");

export const POST = endpoint(async (request) => {
  const handler = POST_ACTIONS[action(request) ?? ""];
  if (!handler) throw new HttpError(405, "Método não permitido");
  return handler(request);
});

export const OPTIONS = preflight;

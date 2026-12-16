// @ts-check
/**
 * Regras puras da página pública do mapa (issue #118): sem DOM, testadas em
 * backend/test/web/lib.test.ts. A posição da visitante só é usada aqui, no
 * aparelho: a distância é calculada no navegador e nunca vai para a API.
 */

/**
 * @typedef {{ status: "em_dia" | "atualizacao_pendente" }} Badge
 * @typedef {{ id: string, name: string, activity: string | null, address: string | null,
 *   hours: string | null, phone: string | null, lat: number, lng: number, training: Badge }} Point
 * @typedef {{ lat: number, lng: number }} Coords
 */

/** Mesmo raio padrão da API (`GET /api/points`): acima disso, "Sem pontos por perto". */
export const NEARBY_KM = 10;
const EARTH_RADIUS_M = 6_371_000;
const METERS_PER_KM = 1000;
const ROUND_TO_M = 10;
const BADGE_STATUSES = ["em_dia", "atualizacao_pendente"];

/** @param {unknown} value */
const text = (value) => (typeof value === "string" && value.trim() ? value.trim() : null);

/** @param {unknown} lat @param {unknown} lng */
export function isValidCoords(lat, lng) {
  return typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

/** Último recurso se /territorios.json não carregar: o padrão de hoje (parte alta de Maceió). */
export const FALLBACK_VIEW = { center: { lat: -9.5605, lng: -35.7845 }, zoom: 11 };

/**
 * Centro e zoom iniciais do mapa a partir de /territorios.json (issue #119), a
 * mesma configuração da API e do app. Arquivo malformado volta ao FALLBACK_VIEW.
 * @param {unknown} body
 * @returns {{ center: Coords, zoom: number }}
 */
export function territoryView(body) {
  const config = body && typeof body === "object" ? /** @type {{ default?: unknown, territories?: unknown }} */ (body) : null;
  const list = Array.isArray(config?.territories) ? config.territories : [];
  const territory = list.find((t) => t && typeof t === "object" && t.id === config?.default) ?? list[0];
  const center = territory?.center;
  const zoom = territory?.zoom?.web;
  if (!center || !isValidCoords(center.lat, center.lng) || typeof zoom !== "number") return FALLBACK_VIEW;
  return { center: { lat: center.lat, lng: center.lng }, zoom };
}

/**
 * Lê a resposta de `GET /api/points` e guarda só os campos que a página mostra.
 * Itens malformados são descartados em vez de quebrar a lista.
 * @param {unknown} body
 * @returns {Point[]}
 */
export function parsePoints(body) {
  const list = body && typeof body === "object" ? /** @type {{ points?: unknown }} */ (body).points : null;
  if (!Array.isArray(list)) return [];
  return list.flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const p = /** @type {Record<string, unknown>} */ (raw);
    const training = /** @type {Record<string, unknown> | null} */ (p.training && typeof p.training === "object" ? p.training : null);
    const status = training?.status;
    const id = text(p.id);
    const name = text(p.name);
    if (!id || !name || !isValidCoords(p.lat, p.lng) || typeof status !== "string" || !BADGE_STATUSES.includes(status)) return [];
    return [
      {
        id,
        name,
        activity: text(p.activity),
        address: text(p.address),
        hours: text(p.hours),
        phone: text(p.phone),
        lat: /** @type {number} */ (p.lat),
        lng: /** @type {number} */ (p.lng),
        training: { status: /** @type {Badge["status"]} */ (status) },
      },
    ];
  });
}

const plain = (/** @type {string} */ v) => v.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Busca por nome, bairro ou atividade, sem diferenciar acento. @template {Point} P @param {P[]} points @param {string} term @returns {P[]} */
export function searchPoints(points, term) {
  const words = plain(term).split(/\s+/).filter(Boolean);
  return words.length ? points.filter((p) => { const text = plain(`${p.name} ${p.address ?? ""} ${p.activity ?? ""}`); return words.every((w) => text.includes(w)); }) : points;
}

/** Distância em metros (haversine). @param {Coords} a @param {Coords} b */
export function distanceMeters(a, b) {
  const rad = (/** @type {number} */ deg) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Sem posição: ordem alfabética. Com posição: do mais perto ao mais longe.
 * @param {Point[]} points
 * @param {Coords | null} from
 * @returns {(Point & { distanceM?: number })[]}
 */
export function sortPoints(points, from) {
  if (!from) return [...points].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return points.map((p) => ({ ...p, distanceM: Math.round(distanceMeters(from, p)) })).sort((a, b) => a.distanceM - b.distanceM);
}

/** True quando há posição e nenhum ponto fica a até NEARBY_KM. @param {{ distanceM?: number }[]} sorted */
export function nothingNearby(sorted) {
  const first = sorted[0];
  return !first || (first.distanceM !== undefined && first.distanceM > NEARBY_KM * METERS_PER_KM);
}

/** "350 m", "1,2 km", "15 km". @param {number} meters */
export function formatDistance(meters) {
  if (meters < METERS_PER_KM) return `${Math.max(ROUND_TO_M, Math.round(meters / ROUND_TO_M) * ROUND_TO_M)} m`;
  const km = meters / METERS_PER_KM;
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: km < 10 ? 1 : 0 }).format(km)} km`;
}

/** Mesmo texto do selo no app (mobile/src/features/training/domain/statusText.ts). @param {Badge} badge */
export function badgeText(badge) {
  return badge.status === "em_dia" ? "Ponto com formação em dia" : "Formação em atualização";
}

/** @param {string} userAgent */
export function platformOf(userAgent) {
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent)) return "ios";
  return "outro";
}

/**
 * Link "Como chegar" que abre o app de mapas do aparelho, como no app
 * (mobile/src/shared/maps/externalMaps.ts): `geo:` no Android (deixa escolher
 * Google Maps, Waze, OsmAnd…), Apple Mapas no iPhone e Google Maps no resto.
 * @param {Point} point
 * @param {"android" | "ios" | "outro"} platform
 */
export function directionsUrl(point, platform) {
  const { lat, lng } = point;
  // Parênteses do nome também codificados: o rótulo do geo: já vem entre parênteses.
  const label = encodeURIComponent(point.name).replace(/\(/g, "%28").replace(/\)/g, "%29");
  if (platform === "android") return `geo:${lat},${lng}?q=${lat},${lng}(${label})`;
  if (platform === "ios") return `https://maps.apple.com/?daddr=${lat},${lng}&dirflg=w`;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
}

/** Número só com dígitos e "+", para o link `tel:`. @param {string} phone */
export function telHref(phone) {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits.length >= 3 ? `tel:${digits}` : null;
}

// @ts-check
/**
 * Página pública do mapa (issue #118): lista + mapa dos pontos aprovados, sem
 * login. Só usa `GET /api/points` (os mesmos campos públicos do app). Todo
 * texto vindo da API entra com textContent, nunca como HTML.
 */
import { createGoogleMap, googleKey } from "./googleMap.js";
import { badgeText, directionsUrl, FALLBACK_VIEW, formatDistance, NEARBY_KM, nothingNearby, parsePoints, platformOf, searchPoints, sortPoints, telHref, territoryView } from "./lib.js";

/** @typedef {import("./lib.js").Point & { distanceM?: number }} ListedPoint */

const API_URL = "/api/points?limite=200";
/** Território padrão (centro e zoom), o mesmo da API e do app (issue #119). */
const TERRITORIES_URL = "/territorios.json";
/** Chave da cópia local que versões anteriores guardavam; só é usada para apagar. */
const LEGACY_CACHE_KEY = "ponto-helo:pontos";
const FETCH_TIMEOUT_MS = 10_000;
const GEO_OPTIONS = { enableHighAccuracy: false, timeout: 15_000, maximumAge: 60_000 };

const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
const els = {
  aviso: $("aviso"),
  resumo: $("resumo"),
  lista: $("pontos"),
  tentar: $("tentar"),
  busca: /** @type {HTMLInputElement} */ ($("busca")),
  localizar: /** @type {HTMLButtonElement} */ ($("localizar")),
  mapaSecao: $("mapa-secao"),
  mapa: $("mapa"),
};

const platform = platformOf(navigator.userAgent);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const darkScheme = matchMedia("(prefers-color-scheme: dark)");

/** @type {{ points: import("./lib.js").Point[], position: import("./lib.js").Coords | null, failed: boolean }} */
const state = { points: [], position: null, failed: false };

// ---------- dados ----------

async function fetchPoints() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(API_URL, { headers: { Accept: "application/json" }, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parsePoints(await res.json());
  } finally {
    clearTimeout(timer);
  }
}

/**
 * A lista de pontos não fica no navegador (issue #148): quem tem acesso ao
 * aparelho não deve achar a lista de pontos depois. Apaga a cópia que
 * versões anteriores deixavam.
 */
function forgetOldCache() {
  try {
    localStorage.removeItem(LEGACY_CACHE_KEY);
  } catch {
    // Armazenamento bloqueado: não há o que apagar.
  }
}

async function load() {
  els.tentar.hidden = true;
  try {
    state.points = await fetchPoints();
    state.failed = false;
    setNotice(null);
  } catch {
    state.failed = true;
    state.points = [];
    els.tentar.hidden = false;
  }
  render();
}

// ---------- lista ----------

/** @param {string | null} message */
function setNotice(message) {
  els.aviso.hidden = !message;
  els.aviso.textContent = message ?? "";
}

/**
 * @param {string} tag
 * @param {string} [className]
 * @param {string} [text]
 */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** @param {ListedPoint} point */
function directionsLink(point) {
  const a = /** @type {HTMLAnchorElement} */ (el("a", "botao", "Como chegar"));
  a.href = directionsUrl(point, platform);
  a.setAttribute("aria-label", `Como chegar: ${point.name}`);
  if (a.href.startsWith("https:")) {
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }
  return a;
}

/** @param {ListedPoint} point */
function badge(point) {
  return el("p", `selo ${point.training.status === "em_dia" ? "" : "pendente"}`.trim(), badgeText(point.training));
}

/** @param {ListedPoint} point */
function pointItem(point) {
  const li = el("li", "ponto");
  li.id = `ponto-${point.id}`;
  const title = el("h3", undefined, point.name);
  li.append(title, badge(point));
  if (point.distanceM !== undefined) li.append(el("p", "distancia", `A ${formatDistance(point.distanceM)} de você, em linha reta`));
  if (point.activity) li.append(el("p", undefined, point.activity));
  if (point.address) li.append(el("p", undefined, point.address));
  if (point.hours) li.append(el("p", undefined, `Horário: ${point.hours}`));

  const actions = el("div", "ponto-acoes");
  actions.append(directionsLink(point));
  const tel = point.phone ? telHref(point.phone) : null;
  if (tel && point.phone) {
    const call = /** @type {HTMLAnchorElement} */ (el("a", "botao secundario", `Ligar: ${point.phone}`));
    call.href = tel;
    actions.append(call);
  }
  if (map) {
    const show = el("button", "botao secundario", "Ver no mapa");
    show.setAttribute("type", "button");
    show.setAttribute("aria-label", `Ver no mapa: ${point.name}`);
    show.addEventListener("click", () => focusOnMap(point));
    actions.append(show);
  }
  li.append(actions);
  return li;
}

function render() {
  const sorted = searchPoints(sortPoints(state.points, state.position), els.busca.value);
  els.lista.replaceChildren(...sorted.map(pointItem));
  if (!sorted.length && state.failed) {
    els.resumo.textContent = "Não foi possível carregar os pontos agora. Confira a internet e tente de novo.";
  } else if (!sorted.length && state.points.length) {
    els.resumo.textContent = "Nenhum ponto com esse nome ou bairro. Confira a busca.";
  } else if (!sorted.length) {
    els.resumo.textContent = "Sem pontos por perto: ainda não há pontos credenciados no mapa.";
  } else if (state.position && nothingNearby(sorted)) {
    const nearest = sorted[0]?.distanceM ?? 0;
    els.resumo.textContent = `Sem pontos por perto: nenhum a até ${NEARBY_KM} km de você. O mais próximo fica a ${formatDistance(nearest)}.`;
  } else if (state.position) {
    els.resumo.textContent = `${count(sorted.length)}, do mais perto ao mais longe.`;
  } else {
    els.resumo.textContent = `${count(sorted.length)}, em ordem alfabética.`;
  }
  updateMap(sorted);
}

/** @param {number} n */
const count = (n) => (n === 1 ? "1 ponto credenciado" : `${n} pontos credenciados`);

// ---------- localização ----------

function locate() {
  if (!("geolocation" in navigator)) {
    setNotice("Este navegador não informa a localização. A lista segue em ordem alfabética.");
    return;
  }
  els.localizar.disabled = true;
  els.localizar.textContent = "Procurando sua localização…";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.position = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      els.localizar.disabled = false;
      els.localizar.textContent = "Atualizar minha localização";
      setNotice(null);
      render();
      fitToNearest();
    },
    (err) => {
      els.localizar.disabled = false;
      if (state.position) {
        els.localizar.textContent = "Atualizar minha localização";
        setNotice("Não foi possível atualizar sua localização agora. A lista usa a posição anterior.");
        return;
      }
      els.localizar.textContent = "Ordenar pelos mais perto de mim";
      setNotice(
        err.code === err.PERMISSION_DENIED
          ? "Sem permissão para usar a localização. A lista segue em ordem alfabética."
          : "Não foi possível obter sua localização agora. A lista segue em ordem alfabética.",
      );
    },
    GEO_OPTIONS,
  );
}

// ---------- mapa (opcional: a lista funciona sem ele) ----------

/** @type {Awaited<ReturnType<typeof createGoogleMap>> | null} */
let map = null;

const cssVar = (/** @type {string} */ name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Centro do território padrão, enquanto não há pontos para enquadrar. */
async function initialView() {
  try {
    const res = await fetch(TERRITORIES_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    return territoryView(res.ok ? await res.json() : null);
  } catch {
    return FALLBACK_VIEW;
  }
}

/** Sem chave, recusado ou sem internet: some o mapa e fica só a lista. */
function dropMap() {
  map = null;
  els.mapa.replaceChildren();
  els.mapaSecao.hidden = true;
  render();
}

async function initMap() {
  const key = await googleKey();
  if (!key) return;
  const view = await initialView();
  els.mapaSecao.hidden = false;
  try {
    map = await createGoogleMap({
      key, container: els.mapa, center: view.center, zoom: view.zoom, dark: darkScheme, reducedMotion: reducedMotion.matches, color: cssVar, popup: popupBox,
      onRefused: dropMap,
    });
    ready();
  } catch {
    dropMap();
  }
}

/** Mapa pronto: mostra os botões "Ver no mapa" e vai ao ponto pedido no endereço, se houver. */
function ready() {
  render();
  const asked = state.points.find((p) => location.hash === `#ponto-${encodeURIComponent(p.id)}`);
  if (asked) focusOnMap(asked);
  else fitToPoints();
}

/** @param {ListedPoint[]} points */
function updateMap(points) {
  map?.update(points, state.position);
}

function fitToPoints() {
  map?.fit(state.points, 48);
}

function fitToNearest() {
  if (!state.position) return;
  const nearest = sortPoints(state.points, state.position)[0];
  map?.fit(nearest && !nothingNearby([nearest]) ? [state.position, nearest] : [state.position], 64);
}

/** @param {ListedPoint} point */
function focusOnMap(point) {
  els.mapaSecao.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "center" });
  map?.focus(point);
}

/** @param {ListedPoint} point */
function popupBox(point) {
  const box = el("div", "popup");
  box.append(el("p", "popup-nome", point.name), badge(point), directionsLink(point));
  return box;
}

// ---------- início ----------

els.busca.addEventListener("input", render);
els.localizar.addEventListener("click", locate);
els.tentar.addEventListener("click", () => void load());
window.addEventListener("online", () => void load());

forgetOldCache();
await load();
void initMap();

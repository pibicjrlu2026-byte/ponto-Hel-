// @ts-check
/**
 * Página pública do mapa (issue #118): lista + mapa dos pontos aprovados, sem
 * login. Só usa `GET /api/points` (os mesmos campos públicos do app). Todo
 * texto vindo da API entra com textContent, nunca como HTML.
 */
import { createGoogleMap, googleKey } from "./googleMap.js";
import { darkMapStyle } from "./mapStyle.js";
import { badgeText, directionsUrl, FALLBACK_VIEW, formatDistance, NEARBY_KM, nothingNearby, parsePoints, platformOf, searchPoints, sortPoints, telHref, territoryView } from "./lib.js";

/** @typedef {import("./lib.js").Point & { distanceM?: number }} ListedPoint */

const API_URL = "/api/points?limite=200";
const MAPLIBRE_URL = "/vendor/maplibre-gl@6.21.0/maplibre-gl.mjs";
const MAPLIBRE_CSS = "/vendor/maplibre-gl@6.21.0/maplibre-gl.css";
/** O escuro é o próprio "liberty" recolorido (mapStyle.js): o "dark" pronto do OpenFreeMap é quase preto. */
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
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
  if (map || google) {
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

/** @type {any} */
let maplibre = null;
/** @type {any} */
let map = null;
/** @type {any} */
let popup = null;
/** Google Maps, quando o deploy tem a chave. @type {Awaited<ReturnType<typeof createGoogleMap>> | null} */
let google = null;
/** O estilo terminou de carregar ("style.load"); isStyleLoaded() fica falso enquanto houver imagem pendente. */
let styleReady = false;

const cssVar = (/** @type {string} */ name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
/** @type {Promise<any> | null} */
let darkStyle = null;
/** Estilo do mapa para o tema atual: a URL no claro, o JSON recolorido no escuro. */
async function currentStyle() {
  if (!darkScheme.matches) return STYLE_URL;
  darkStyle ??= fetch(STYLE_URL)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then(darkMapStyle)
    .catch(() => {
      darkStyle = null;
      return STYLE_URL;
    });
  return darkStyle;
}
const move = (/** @type {object} */ camera) => (reducedMotion.matches ? map.jumpTo(camera) : map.easeTo({ ...camera, duration: 600 }));

const PT_BR = {
  "AttributionControl.ToggleAttribution": "Mostrar ou ocultar créditos do mapa",
  "AttributionControl.MapFeedback": "Sugerir correção no mapa",
  "Map.Title": "Mapa dos pontos",
  "NavigationControl.ResetBearing": "Voltar o norte para cima",
  "NavigationControl.ZoomIn": "Aproximar",
  "NavigationControl.ZoomOut": "Afastar",
  "Popup.Close": "Fechar",
  "CooperativeGesturesHandler.WindowsHelpText": "Use Ctrl + rolagem para aproximar o mapa",
  "CooperativeGesturesHandler.MacHelpText": "Use ⌘ + rolagem para aproximar o mapa",
  "CooperativeGesturesHandler.MobileHelpText": "Use dois dedos para mover o mapa",
};

function loadCss(/** @type {string} */ href) {
  return new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.onload = resolve;
    link.onerror = reject;
    document.head.append(link);
  });
}

/** Centro do território padrão, enquanto não há pontos para enquadrar. */
async function initialView() {
  try {
    const res = await fetch(TERRITORIES_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    return territoryView(res.ok ? await res.json() : null);
  } catch {
    return FALLBACK_VIEW;
  }
}

/** Google Maps com a chave do deploy; devolve false para cair no OpenStreetMap. */
async function initGoogle() {
  const key = await googleKey();
  if (!key) return false;
  const view = await initialView();
  els.mapaSecao.hidden = false;
  try {
    google = await createGoogleMap({
      key, container: els.mapa, center: view.center, zoom: view.zoom, dark: darkScheme, reducedMotion: reducedMotion.matches, color: cssVar, popup: popupBox,
      onRefused: () => {
        // Recusada depois de já ter aberto: troca pelo OpenStreetMap.
        if (!google) return;
        google = null;
        els.mapa.replaceChildren();
        void initMapLibre();
      },
    });
    ready();
    return true;
  } catch {
    google = null;
    els.mapa.replaceChildren();
    return false;
  }
}

/** Mapa pronto: mostra os botões "Ver no mapa" e vai ao ponto pedido no endereço, se houver. */
function ready() {
  render();
  const asked = state.points.find((p) => location.hash === `#ponto-${encodeURIComponent(p.id)}`);
  if (asked) focusOnMap(asked);
  else fitToPoints();
}

async function initMapLibre() {
  try {
    const view = await initialView();
    await loadCss(MAPLIBRE_CSS);
    maplibre = await import(MAPLIBRE_URL);
    els.mapaSecao.hidden = false;
    map = new maplibre.Map({
      container: els.mapa,
      style: await currentStyle(),
      center: view.center,
      zoom: view.zoom,
      locale: PT_BR,
      cooperativeGestures: true,
      fadeDuration: reducedMotion.matches ? 0 : 300,
      attributionControl: { compact: true },
      maxPitch: 0,
    });
    map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
    map.on("style.load", () => {
      styleReady = true;
      updateMap(sortPoints(state.points, state.position));
    });
    map.on("click", "pontos", (/** @type {any} */ e) => {
      const id = e.features?.[0]?.properties?.id;
      const point = state.points.find((p) => p.id === id);
      if (point) openPopup(point);
    });
    // Créditos recolhidos no botão "i" para não cobrir o mapa no celular (também estão no rodapé).
    map.once("idle", () => {
      const attrib = els.mapa.querySelector(".maplibregl-compact-show");
      /** @type {HTMLElement | null | undefined} */ (attrib?.querySelector(".maplibregl-ctrl-attrib-button"))?.click();
    });
    map.on("mouseenter", "pontos", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "pontos", () => (map.getCanvas().style.cursor = ""));
    darkScheme.addEventListener("change", async () => {
      styleReady = false;
      map.setStyle(await currentStyle());
    });
    ready();
  } catch {
    // Sem WebGL, sem internet para os mapas ou navegador antigo: fica só a lista.
    els.mapaSecao.hidden = true;
    map = null;
  }
}

/** @param {ListedPoint[]} points */
function updateMap(points) {
  google?.update(points, state.position);
  if (!map || !styleReady) return;
  const data = {
    type: "FeatureCollection",
    features: points.map((p) => ({ type: "Feature", properties: { id: p.id }, geometry: { type: "Point", coordinates: [p.lng, p.lat] } })),
  };
  const me = {
    type: "FeatureCollection",
    features: state.position ? [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [state.position.lng, state.position.lat] } }] : [],
  };
  if (map.getSource("pontos")) {
    map.getSource("pontos").setData(data);
    map.getSource("voce").setData(me);
    return;
  }
  map.addSource("pontos", { type: "geojson", data });
  map.addSource("voce", { type: "geojson", data: me });
  map.addLayer({
    id: "voce",
    type: "circle",
    source: "voce",
    paint: { "circle-radius": 7, "circle-color": cssVar("--local"), "circle-stroke-width": 3, "circle-stroke-color": "#FFFFFF" },
  });
  map.addLayer({
    id: "pontos",
    type: "circle",
    source: "pontos",
    paint: { "circle-radius": 10, "circle-color": cssVar("--primaria"), "circle-stroke-width": 3, "circle-stroke-color": cssVar("--fundo") },
  });
}

function fitToPoints() {
  google?.fit(state.points, 48);
  if (!map || !state.points.length) return;
  const bounds = new maplibre.LngLatBounds();
  for (const p of state.points) bounds.extend([p.lng, p.lat]);
  map.fitBounds(bounds, { padding: 48, maxZoom: 15, animate: false });
}

function fitToNearest() {
  if (google && state.position) {
    const near = sortPoints(state.points, state.position)[0];
    google.fit(near && !nothingNearby([near]) ? [state.position, near] : [state.position], 64);
  }
  if (!map || !state.position) return;
  const bounds = new maplibre.LngLatBounds([state.position.lng, state.position.lat], [state.position.lng, state.position.lat]);
  const nearest = sortPoints(state.points, state.position)[0];
  if (nearest && !nothingNearby([nearest])) bounds.extend([nearest.lng, nearest.lat]);
  map.fitBounds(bounds, { padding: 64, maxZoom: 15, animate: !reducedMotion.matches });
}

/** @param {ListedPoint} point */
function focusOnMap(point) {
  els.mapaSecao.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "center" });
  if (google) return google.focus(point);
  move({ center: [point.lng, point.lat], zoom: Math.max(map.getZoom(), 15) });
  openPopup(point);
}

/** @param {ListedPoint} point */
function popupBox(point) {
  const box = el("div", "popup");
  box.append(el("p", "popup-nome", point.name), badge(point), directionsLink(point));
  return box;
}

/** @param {ListedPoint} point */
function openPopup(point) {
  const box = popupBox(point);
  popup?.remove();
  popup = new maplibre.Popup({ offset: 14, maxWidth: "280px", focusAfterOpen: true }).setLngLat([point.lng, point.lat]).setDOMContent(box).addTo(map);
}

// ---------- início ----------

els.busca.addEventListener("input", render);
els.localizar.addEventListener("click", locate);
els.tentar.addEventListener("click", () => void load());
window.addEventListener("online", () => void load());

forgetOldCache();
await load();
if (!(await initGoogle())) void initMapLibre();

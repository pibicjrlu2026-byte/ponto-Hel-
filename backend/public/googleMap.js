// @ts-check
/**
 * Google Maps na página do mapa, com a mesma chave web do app (restrita ao
 * domínio). Sem chave ou com chave recusada, a página fica só com a lista.
 */
/** @typedef {import("./lib.js").Point} Point */
/** @typedef {import("./lib.js").Coords} Coords */

/** Gerado por scripts/buildWebApp.sh quando o deploy tem a chave. */
const CONFIG_URL = "/app/maps.json";
const TIMEOUT_MS = 10_000;

/** Mesmas cores do mapa escuro do app (mobile/src/features/map/components/googleDarkStyle.ts). */
const DARK_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#383135" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#d9cfd6" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#1d191e" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#24302a" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#4a424d" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#1d191e" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#5c5260" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#1f2a3d" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#9fb3cf" }] },
];

/** @returns {Promise<string | null>} */
export async function googleKey() {
  try {
    const res = await fetch(CONFIG_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const key = res.ok ? (await res.json()).googleMapsKey : null;
    return typeof key === "string" && key ? key : null;
  } catch {
    return null;
  }
}

/** @param {string} key @param {() => void} onRefused */
function loadApi(key, onRefused) {
  return new Promise((resolve, reject) => {
    const w = /** @type {any} */ (window);
    const timer = setTimeout(() => reject(new Error("Google Maps não respondeu")), TIMEOUT_MS);
    w.__phGmReady = () => {
      clearTimeout(timer);
      resolve(w.google.maps);
    };
    // Domínio fora da restrição ou API desligada: o Google só avisa depois de carregar.
    w.gm_authFailure = () => {
      clearTimeout(timer);
      reject(new Error("Chave recusada"));
      onRefused();
    };
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?${new URLSearchParams({ key, v: "weekly", loading: "async", callback: "__phGmReady", language: "pt-BR", region: "BR" })}`;
    script.async = true;
    script.onerror = () => {
      clearTimeout(timer);
      reject(new Error("Google Maps não carregou"));
    };
    document.head.append(script);
  });
}

/**
 * @param {{ key: string, container: HTMLElement, center: Coords, zoom: number, dark: MediaQueryList, reducedMotion: boolean, color: (name: string) => string, popup: (p: Point) => HTMLElement, onRefused: () => void }} options
 */
export async function createGoogleMap({ key, container, center, zoom, dark, reducedMotion, color, popup, onRefused }) {
  const gm = /** @type {any} */ (await loadApi(key, onRefused));
  const styles = () => (dark.matches ? DARK_STYLE : null);
  const map = new gm.Map(container, { center, zoom, styles: styles(), disableDefaultUI: true, zoomControl: true, fullscreenControl: true, clickableIcons: false, gestureHandling: "cooperative" });
  const info = new gm.InfoWindow({ maxWidth: 280 });
  /** @type {Map<string, any>} */
  let markers = new Map();
  /** @type {any} */
  let me = null;
  const dot = (/** @type {number} */ scale, /** @type {string} */ fill) => ({ path: gm.SymbolPath.CIRCLE, scale, fillColor: fill, fillOpacity: 1, strokeColor: color("--fundo"), strokeWeight: 3 });

  const api = {
    /** @param {Point[]} points @param {Coords | null} position */
    update(points, position) {
      markers.forEach((m) => m.setMap(null));
      markers = new Map(
        points.map((p) => {
          const marker = new gm.Marker({ map, position: { lat: p.lat, lng: p.lng }, title: p.name, label: { text: "H", color: color("--sobre-primaria"), fontWeight: "800", fontSize: "16px" }, icon: dot(15, color("--primaria")) });
          marker.addListener("click", () => api.open(p));
          return [p.id, marker];
        }),
      );
      me?.setMap(null);
      me = position ? new gm.Marker({ map, position, title: "Você está aqui", zIndex: 1000, icon: dot(8, color("--local")) }) : null;
    },
    /** @param {Coords[]} coords @param {number} padding */
    fit(coords, padding) {
      if (!coords.length) return;
      const bounds = new gm.LatLngBounds();
      for (const c of coords) bounds.extend({ lat: c.lat, lng: c.lng });
      gm.event.addListenerOnce(map, "idle", () => map.getZoom() > 15 && map.setZoom(15));
      map.fitBounds(bounds, padding);
    },
    /** @param {Point} p */
    focus(p) {
      if (reducedMotion) map.setCenter({ lat: p.lat, lng: p.lng });
      else map.panTo({ lat: p.lat, lng: p.lng });
      if (map.getZoom() < 15) map.setZoom(15);
      api.open(p);
    },
    /** @param {Point} p */
    open(p) {
      info.setContent(popup(p));
      info.open({ map, anchor: markers.get(p.id) });
    },
  };
  dark.addEventListener("change", () => map.setOptions({ styles: styles() }));
  return api;
}

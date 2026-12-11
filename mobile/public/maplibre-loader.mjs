// Carrega a MapLibre que o site já publica em /vendor (mesma origem, sem CDN)
// e avisa o web app. Arquivo próprio porque a CSP não aceita script inline.
import * as maplibre from "/vendor/maplibre-gl@6.21.0/maplibre-gl.mjs";
window.__maplibre = maplibre;
window.dispatchEvent(new Event("maplibre-ready"));

import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useReduceMotion } from "@/shared/a11y/useReduceMotion";
import { useMapStyle, usePalette } from "@/shared/ui/theme";
import { aroundMe, boundsOf, framingTargets, nextFrameKey } from "../domain/framing";
import { MapLoadingCover } from "./MapLoadingCover";
import { CAMERA_MS, INITIAL_CENTER, lineToDraw, ROUTE_LINE, ZOOM, type MapCanvasProps } from "./types";

// Web app (iPhone pelo Safari): MapLibre GL JS servida pelo próprio site em /vendor.
const CSS_URL = "/vendor/maplibre-gl@6.21.0/maplibre-gl.css";
const BASE = (process.env.EXPO_BASE_URL ?? "").replace(/\/$/, "");
const LOADER_URL = `${BASE}/maplibre-loader.mjs`;

/* eslint-disable @typescript-eslint/no-explicit-any */
type MapLib = any;
type GlMap = any;
type GlMarker = any;
type Win = typeof globalThis & { __maplibre?: MapLib; document?: any };

let loading: Promise<MapLib> | null = null;

function loadMapLibre(): Promise<MapLib> {
  const w = globalThis as Win;
  if (w.__maplibre) return Promise.resolve(w.__maplibre);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const doc = w.document;
    if (!doc.querySelector(`link[href="${CSS_URL}"]`)) {
      const css = doc.createElement("link");
      css.rel = "stylesheet";
      css.href = CSS_URL;
      doc.head.appendChild(css);
    }
    globalThis.addEventListener?.("maplibre-ready", () => resolve(w.__maplibre), { once: true });
    const script = doc.createElement("script");
    script.type = "module";
    script.src = LOADER_URL;
    script.onerror = () => {
      loading = null;
      reject(new Error("MapLibre não carregou"));
    };
    doc.head.appendChild(script);
  });
  return loading;
}

function pinElement(doc: any, color: string, border: string, label: string, onClick?: () => void) {
  const el = doc.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", label);
  el.textContent = "H";
  Object.assign(el.style, {
    width: "34px",
    height: "34px",
    borderRadius: "17px",
    border: `3px solid ${border}`,
    background: color,
    color: "#fff",
    font: "800 16px system-ui, sans-serif",
    cursor: "pointer",
    padding: "0",
  });
  if (onClick) el.addEventListener("click", onClick);
  return el;
}

function meElement(doc: any, color: string, border: string) {
  const el = doc.createElement("div");
  el.setAttribute("aria-label", "Você está aqui");
  Object.assign(el.style, { width: "20px", height: "20px", borderRadius: "10px", border: `3px solid ${border}`, background: color });
  return el;
}

const toLngLat = (c: { latitude: number; longitude: number }): [number, number] => [c.longitude, c.latitude];

/** Mapa web sem chave: MapLibre GL JS com OpenStreetMap, mesmo contrato do nativo (MapCanvasProps). */
export function MapLibreWebMap({ me, points, nearest, padding, route, follow = false, onSelectPoint, onView, recenter = 0 }: MapCanvasProps) {
  const palette = usePalette();
  const mapStyle = useMapStyle();
  const reduceMotion = useReduceMotion();
  const host = useRef<any>(null);
  const map = useRef<GlMap>(null);
  const lib = useRef<MapLib>(null);
  const markers = useRef<GlMarker[]>([]);
  const meMarker = useRef<GlMarker>(null);
  const framed = useRef<string | null>(null);
  const recentered = useRef(recenter);
  const select = useRef(onSelectPoint);
  select.current = onSelectPoint;
  const view = useRef(onView);
  view.current = onView;
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Cria o mapa uma vez.
  useEffect(() => {
    let alive = true;
    void loadMapLibre()
      .then((maplibre) => {
        const parent = host.current as unknown as HTMLElement | null;
        if (!alive || !parent) return;
        // Div próprio com posição inline: o CSS da MapLibre põe position: relative
        // no container e, no View do react-native-web, a altura cairia para 0.
        const container = (globalThis as Win).document.createElement("div");
        Object.assign(container.style, { position: "absolute", inset: "0" });
        parent.appendChild(container);
        lib.current = maplibre;
        const m = new maplibre.Map({
          container,
          style: mapStyle,
          center: toLngLat(INITIAL_CENTER),
          zoom: ZOOM.city,
          attributionControl: { compact: true },
        });
        m.on("load", () => {
          setLoaded(true);
          setReady(true);
        });
        m.on("moveend", () => {
          const b = m.getBounds();
          view.current?.({ ne: { latitude: b.getNorth(), longitude: b.getEast() }, sw: { latitude: b.getSouth(), longitude: b.getWest() } });
        });
        m.on("error", () => setLoaded(true));
        map.current = m;
      })
      .catch(() => setLoaded(true));
    return () => {
      alive = false;
      const container = map.current?.getContainer();
      map.current?.remove();
      container?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tema claro/escuro.
  useEffect(() => {
    if (map.current && ready) map.current.setStyle(mapStyle);
  }, [mapStyle, ready]);

  // Rota (ou reta até o ponto), redesenhada depois de trocar o estilo.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const draw = () => {
      const line = lineToDraw({ me, nearest, route });
      const data = {
        type: "FeatureCollection",
        features: line.length > 1 ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: line.map(toLngLat) } }] : [],
      };
      const source = m.getSource("rota");
      if (source) return source.setData(data);
      m.addSource("rota", { type: "geojson", data });
      m.addLayer({ id: "rota-borda", type: "line", source: "rota", paint: { "line-color": palette.background, "line-width": ROUTE_LINE.outline }, layout: { "line-cap": "round" } });
      m.addLayer({ id: "rota-linha", type: "line", source: "rota", paint: { "line-color": palette.primary, "line-width": ROUTE_LINE.line }, layout: { "line-cap": "round" } });
    };
    if (m.isStyleLoaded()) draw();
    else m.once("styledata", draw);
  }, [me, nearest, route, ready, mapStyle, palette.background, palette.primary]);

  // Marcadores dos pontos.
  useEffect(() => {
    const m = map.current;
    const maplibre = lib.current;
    if (!m || !maplibre || !ready) return;
    const doc = (globalThis as Win).document;
    markers.current.forEach((mk) => mk.remove());
    markers.current = points.map((p) =>
      new maplibre.Marker({ element: pinElement(doc, palette.primary, palette.background, `Ponto de acolhimento: ${p.name}`, () => select.current?.(p)), anchor: "bottom" })
        .setLngLat(toLngLat(p))
        .addTo(m),
    );
  }, [points, ready, palette.primary, palette.background]);

  // Marcador da pessoa.
  useEffect(() => {
    const m = map.current;
    const maplibre = lib.current;
    if (!m || !maplibre || !ready) return;
    meMarker.current?.remove();
    meMarker.current = me ? new maplibre.Marker({ element: meElement((globalThis as Win).document, palette.location, palette.background) }).setLngLat(toLngLat(me)).addTo(m) : null;
  }, [me, ready, palette.location, palette.background]);

  // Câmera: segue no modo GPS; fora dele, enquadra a pessoa e os pontos por perto uma vez.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !me) return;
    const duration = (ms: number) => (reduceMotion ? 0 : ms);
    if (follow) {
      framed.current = null;
      m.easeTo({ center: toLngLat(me), zoom: ZOOM.following, duration: duration(CAMERA_MS.follow), padding });
      return;
    }
    if (recentered.current !== recenter) {
      recentered.current = recenter;
      const { ne, sw } = aroundMe(me);
      m.fitBounds([toLngLat(sw), toLngLat(ne)], { padding, duration: duration(CAMERA_MS.frame) });
      return;
    }
    const targets = nearest ? framingTargets(me, nearest, points) : null;
    const key = nextFrameKey(framed.current, nearest && targets ? `${nearest.id}:${targets.length}` : null);
    if (!key) return;
    framed.current = key;
    if (!targets) {
      m.easeTo({ center: toLngLat(me), zoom: ZOOM.person, duration: duration(CAMERA_MS.frame) });
      return;
    }
    const { ne, sw } = boundsOf(targets);
    m.fitBounds([toLngLat(sw), toLngLat(ne)], { padding, duration: duration(CAMERA_MS.frame), maxZoom: ZOOM.following });
  }, [me, nearest, points, padding, follow, ready, reduceMotion, recenter]);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.background }]}>
      <View ref={host} style={StyleSheet.absoluteFill} accessibilityLabel="Mapa dos pontos de acolhimento" />
      <MapLoadingCover loaded={loaded} />
    </View>
  );
}

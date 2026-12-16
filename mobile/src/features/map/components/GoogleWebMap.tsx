import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useReduceMotion } from "@/shared/a11y/useReduceMotion";
import { useIsDark, usePalette } from "@/shared/ui/theme";
import { aroundMe, boundsOf, framingTargets, nextFrameKey } from "../domain/framing";
import { DARK_GOOGLE_STYLE } from "./googleDarkStyle";
import { MapLoadingCover } from "./MapLoadingCover";
import { INITIAL_CENTER, lineToDraw, ROUTE_LINE, ZOOM, type MapCanvasProps } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Gm = any;
type Win = typeof globalThis & { google?: { maps?: Gm }; document?: any; __phGmReady?: () => void; gm_authFailure?: () => void };

const PIN_RADIUS = 15;
const ME_RADIUS = 8;

let loading: Promise<Gm> | null = null;
let authFailed = false;
const authListeners = new Set<() => void>();

/**
 * A chave recusada (domínio fora da restrição, API desligada) só aparece depois
 * de o script carregar: o Google chama gm_authFailure e apaga o mapa.
 */
export function onGoogleAuthFailure(listener: () => void): () => void {
  if (authFailed) listener();
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

/** Carrega a Maps JavaScript API uma vez. Rejeita se o script falhar ou a chave já tiver sido recusada. */
export function loadGoogleMaps(key: string): Promise<Gm> {
  const w = globalThis as Win;
  if (authFailed) return Promise.reject(new Error("Chave do Google Maps recusada"));
  if (w.google?.maps?.Map) return Promise.resolve(w.google.maps);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const fail = () => {
      loading = null;
      reject(new Error("Google Maps não carregou"));
    };
    w.__phGmReady = () => resolve(w.google!.maps);
    w.gm_authFailure = () => {
      authFailed = true;
      fail();
      authListeners.forEach((l) => l());
    };
    const params = new URLSearchParams({ key, v: "weekly", loading: "async", callback: "__phGmReady", language: "pt-BR", region: "BR" });
    const script = w.document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.onerror = fail;
    w.document.head.appendChild(script);
  });
  return loading;
}

const toLatLng = (c: { latitude: number; longitude: number }) => ({ lat: c.latitude, lng: c.longitude });

/** Centro do mapa que deixa `at` no meio da parte visível, acima do painel (`shift` em pixels). */
export function centerAbove(maps: Gm, map: Gm, at: { lat: number; lng: number }, shift: number) {
  const projection = map.getProjection?.();
  if (!projection) return at;
  const point = projection.fromLatLngToPoint(new maps.LatLng(at.lat, at.lng));
  return projection.fromPointToLatLng(new maps.Point(point.x, point.y + shift / 2 ** map.getZoom()));
}

type Props = MapCanvasProps & { apiKey: string; onFail: () => void };

/** Mapa web com Google Maps (chave web restrita ao domínio). Mesmo contrato do nativo. */
export function GoogleWebMap({ me, points, nearest, padding, route, follow = false, onSelectPoint, onView, recenter = 0, apiKey, onFail }: Props) {
  const palette = usePalette();
  const dark = useIsDark();
  const reduceMotion = useReduceMotion();
  const host = useRef<any>(null);
  const gm = useRef<Gm>(null);
  const map = useRef<Gm>(null);
  const markers = useRef<Gm[]>([]);
  const meMarker = useRef<Gm>(null);
  const lines = useRef<Gm[]>([]);
  const framed = useRef<string | null>(null);
  const recentered = useRef(recenter);
  const select = useRef(onSelectPoint);
  select.current = onSelectPoint;
  const view = useRef(onView);
  view.current = onView;
  const fail = useRef(onFail);
  fail.current = onFail;
  const [ready, setReady] = useState(false);

  useEffect(() => onGoogleAuthFailure(() => fail.current()), []);

  useEffect(() => {
    let alive = true;
    loadGoogleMaps(apiKey)
      .then((maps) => {
        const parent = host.current as unknown as HTMLElement | null;
        if (!alive || !parent) return;
        const container = (globalThis as Win).document.createElement("div");
        Object.assign(container.style, { position: "absolute", inset: "0" });
        parent.appendChild(container);
        gm.current = maps;
        map.current = new maps.Map(container, {
          center: toLatLng(INITIAL_CENTER),
          zoom: ZOOM.city,
          disableDefaultUI: true,
          // No toque, a pinça resolve; os botões ficavam presos atrás do painel.
          zoomControl: !(globalThis as Win).matchMedia?.("(pointer: coarse)").matches,
          zoomControlOptions: { position: maps.ControlPosition?.RIGHT_CENTER },
          clickableIcons: false,
          gestureHandling: "greedy",
          styles: dark ? DARK_GOOGLE_STYLE : null,
        });
        map.current.addListener("idle", () => {
          const b = map.current?.getBounds();
          if (!b) return;
          const [ne, sw] = [b.getNorthEast(), b.getSouthWest()];
          view.current?.({ ne: { latitude: ne.lat(), longitude: ne.lng() }, sw: { latitude: sw.lat(), longitude: sw.lng() } });
        });
        maps.event.addListenerOnce(map.current, "tilesloaded", () => alive && setReady(true));
      })
      .catch(() => alive && fail.current());
    return () => {
      alive = false;
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  useEffect(() => {
    map.current?.setOptions({ styles: dark ? DARK_GOOGLE_STYLE : null });
  }, [dark, ready]);

  // Rota (ou reta até o ponto): borda + linha, como no app.
  useEffect(() => {
    const maps = gm.current;
    if (!maps || !map.current || !ready) return;
    lines.current.forEach((l) => l.setMap(null));
    const path = lineToDraw({ me, nearest, route }).map(toLatLng);
    lines.current =
      path.length > 1
        ? [
            new maps.Polyline({ map: map.current, path, strokeColor: palette.background, strokeWeight: ROUTE_LINE.outline, strokeOpacity: 1 }),
            new maps.Polyline({ map: map.current, path, strokeColor: palette.primary, strokeWeight: ROUTE_LINE.line, strokeOpacity: 1 }),
          ]
        : [];
  }, [me, nearest, route, ready, palette.background, palette.primary]);

  // Marcadores dos pontos: círculo com "H", como no app.
  useEffect(() => {
    const maps = gm.current;
    if (!maps || !map.current || !ready) return;
    markers.current.forEach((mk) => mk.setMap(null));
    markers.current = points.map((p) => {
      const mk = new maps.Marker({
        map: map.current,
        position: toLatLng(p),
        title: `Ponto de acolhimento: ${p.name}`,
        label: { text: "H", color: "#FFFFFF", fontWeight: "800", fontSize: "16px" },
        icon: { path: maps.SymbolPath.CIRCLE, scale: PIN_RADIUS, fillColor: palette.primary, fillOpacity: 1, strokeColor: palette.background, strokeWeight: 3 },
      });
      mk.addListener("click", () => select.current?.(p));
      return mk;
    });
  }, [points, ready, palette.primary, palette.background]);

  useEffect(() => {
    const maps = gm.current;
    if (!maps || !map.current || !ready) return;
    meMarker.current?.setMap(null);
    meMarker.current = me
      ? new maps.Marker({
          map: map.current,
          position: toLatLng(me),
          title: "Você está aqui",
          zIndex: 1000,
          icon: { path: maps.SymbolPath.CIRCLE, scale: ME_RADIUS, fillColor: palette.location, fillOpacity: 1, strokeColor: palette.background, strokeWeight: 3 },
        })
      : null;
  }, [me, ready, palette.location, palette.background]);

  // Câmera: segue no modo GPS; fora dele, enquadra a pessoa e os pontos por perto uma vez.
  useEffect(() => {
    const maps = gm.current;
    const m = map.current;
    if (!maps || !m || !ready || !me) return;
    if (follow) {
      framed.current = null;
      m.setZoom(ZOOM.following);
      const center = centerAbove(maps, m, toLatLng(me), (padding.bottom - padding.top) / 2);
      if (reduceMotion) m.setCenter(center);
      else m.panTo(center);
      return;
    }
    if (recentered.current !== recenter) {
      recentered.current = recenter;
      const { ne, sw } = aroundMe(me);
      m.fitBounds(new maps.LatLngBounds(toLatLng(sw), toLatLng(ne)), padding);
      return;
    }
    const targets = nearest ? framingTargets(me, nearest, points) : null;
    const key = nextFrameKey(framed.current, nearest && targets ? `${nearest.id}:${targets.length}` : null);
    if (!key) return;
    framed.current = key;
    if (!targets) {
      m.setCenter(toLatLng(me));
      m.setZoom(ZOOM.person);
      return;
    }
    const { ne, sw } = boundsOf(targets);
    m.fitBounds(new maps.LatLngBounds(toLatLng(sw), toLatLng(ne)), padding);
    if (m.getZoom() > ZOOM.following) m.setZoom(ZOOM.following);
  }, [me, nearest, points, padding, follow, ready, reduceMotion, recenter]);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.background }]}>
      <View ref={host} style={StyleSheet.absoluteFill} accessibilityLabel="Mapa dos pontos de acolhimento" />
      <MapLoadingCover loaded={ready} />
    </View>
  );
}

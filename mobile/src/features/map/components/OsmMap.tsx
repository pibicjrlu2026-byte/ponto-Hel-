import { Camera, GeoJSONSource, Layer, Map, Marker, type CameraRef } from "@maplibre/maplibre-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useReduceMotion } from "@/shared/a11y/useReduceMotion";
import { useMapStyle, usePalette } from "@/shared/ui/theme";
import { aroundMe, boundsOf, framingTargets, nextFrameKey } from "../domain/framing";
import { MapLoadingCover } from "./MapLoadingCover";
import { MeDot, PointPin } from "./pins";
import { CAMERA_MS, INITIAL_CENTER, lineToDraw, ROUTE_LINE, ZOOM, type MapCanvasProps } from "./types";

/** OpenStreetMap via MapLibre + OpenFreeMap: sem chave e sem cartão. */
export function OsmMap({ me, points, nearest, padding, route, follow = false, onSelectPoint, onView, recenter = 0 }: MapCanvasProps) {
  const palette = usePalette();
  const mapStyle = useMapStyle();
  const reduceMotion = useReduceMotion();
  const camera = useRef<CameraRef>(null);
  const framed = useRef<string | null>(null);
  const recentered = useRef(recenter);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!me) return;
    const duration = (ms: number) => (reduceMotion ? 0 : ms);
    const center: [number, number] = [me.longitude, me.latitude];
    if (follow) {
      framed.current = null; // ao sair do modo GPS, enquadra de novo
      camera.current?.easeTo({ center, zoom: ZOOM.following, duration: duration(CAMERA_MS.follow), padding });
      return;
    }
    if (recentered.current !== recenter) {
      recentered.current = recenter;
      const { ne, sw } = aroundMe(me);
      camera.current?.fitBounds([sw.longitude, sw.latitude, ne.longitude, ne.latitude], { padding, duration: duration(CAMERA_MS.frame) });
      return;
    }
    const targets = nearest ? framingTargets(me, nearest, points) : null;
    const key = nextFrameKey(framed.current, nearest && targets ? `${nearest.id}:${targets.length}` : null);
    if (!key) return;
    framed.current = key;
    if (!targets) {
      camera.current?.easeTo({ center, zoom: ZOOM.person, duration: duration(CAMERA_MS.frame) });
      return;
    }
    const { ne, sw } = boundsOf(targets);
    camera.current?.fitBounds([sw.longitude, sw.latitude, ne.longitude, ne.latitude], { padding, duration: duration(CAMERA_MS.frame) });
  }, [me, nearest, points, padding, follow, reduceMotion, recenter]);

  // A fonte da rota fica sempre montada (vazia sem rota) para não depender da ordem de carregamento do estilo.
  const routeShape = useMemo<GeoJSON.FeatureCollection<GeoJSON.LineString>>(() => {
    const line = lineToDraw({ me, nearest, route });
    return {
      type: "FeatureCollection",
      features: line.length > 1
        ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: line.map((c) => [c.longitude, c.latitude]) } }]
        : [],
    };
  }, [me, nearest, route]);

  const onLoaded = () => setLoaded(true);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.background }]}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={mapStyle}
        logo={false}
        compass
        accessibilityLabel="Mapa dos pontos de acolhimento"
        onRegionDidChange={(e) => {
          const [west, south, east, north] = e.nativeEvent.bounds;
          onView?.({ ne: { latitude: north, longitude: east }, sw: { latitude: south, longitude: west } });
        }}
        onDidFinishLoadingMap={onLoaded}
        onDidFailLoadingMap={onLoaded}
      >
        <Camera ref={camera} initialViewState={{ center: [INITIAL_CENTER.longitude, INITIAL_CENTER.latitude], zoom: ZOOM.city }} />
        <GeoJSONSource id="rota" data={routeShape}>
          <Layer type="line" id="rota-borda" paint={{ "line-color": palette.background, "line-width": ROUTE_LINE.outline }} layout={{ "line-cap": "round" }} />
          <Layer type="line" id="rota-linha" paint={{ "line-color": palette.primary, "line-width": ROUTE_LINE.line }} layout={{ "line-cap": "round" }} />
        </GeoJSONSource>
        {points.map((p) => (
          <Marker key={p.id} id={p.id} lngLat={[p.longitude, p.latitude]} anchor="bottom" onPress={() => onSelectPoint?.(p)}>
            <PointPin name={p.name} />
          </Marker>
        ))}
        {me && (
          <Marker id="eu" lngLat={[me.longitude, me.latitude]} anchor="center">
            <MeDot />
          </Marker>
        )}
      </Map>
      <MapLoadingCover loaded={loaded} />
    </View>
  );
}

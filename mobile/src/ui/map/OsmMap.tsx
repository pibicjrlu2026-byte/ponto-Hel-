import { Camera, GeoJSONSource, Layer, Map, Marker, type CameraRef } from "@maplibre/maplibre-react-native";
import { useEffect, useMemo, useRef } from "react";
import { StyleSheet } from "react-native";
import { boundsFor, nextFrameKey } from "@/domain/framing";
import { useMapStyle, usePalette } from "@/ui/theme";
import { MeDot, PointPin } from "./pins";
import { INITIAL_CENTER, type MapCanvasProps } from "./types";

/** OpenStreetMap via MapLibre + OpenFreeMap: sem chave e sem cartão. */
export function OsmMap({ me, points, nearest, padding, route: path, follow = false }: MapCanvasProps) {
  const palette = usePalette();
  const mapStyle = useMapStyle();
  const camera = useRef<CameraRef>(null);
  const framed = useRef<string | null>(null);

  useEffect(() => {
    if (!me) return;
    if (follow) {
      framed.current = null; // ao sair do modo GPS, enquadra de novo
      camera.current?.easeTo({ center: [me.longitude, me.latitude], zoom: 17, duration: 500, padding });
      return;
    }
    const key = nextFrameKey(framed.current, nearest?.id ?? null);
    if (!key) return;
    framed.current = key;
    if (!nearest) {
      camera.current?.easeTo({ center: [me.longitude, me.latitude], zoom: 15, duration: 600 });
      return;
    }
    const { ne, sw } = boundsFor(me, nearest);
    camera.current?.fitBounds([sw.longitude, sw.latitude, ne.longitude, ne.latitude], { padding, duration: 600 });
  }, [me, nearest, padding, follow]);

  // A fonte da rota fica sempre montada (vazia sem rota) para não depender da ordem de carregamento do estilo.
  const route = useMemo<GeoJSON.FeatureCollection<GeoJSON.LineString>>(
    () => ({
      type: "FeatureCollection",
      features: path?.length
        ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: path.map((c) => [c.longitude, c.latitude]) } }]
        : me && nearest
          ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[me.longitude, me.latitude], [nearest.longitude, nearest.latitude]] } }]
          : [],
    }),
    [me, nearest, path],
  );

  return (
    <Map style={StyleSheet.absoluteFill} mapStyle={mapStyle} logo={false} compass accessibilityLabel="Mapa dos pontos de acolhimento">
      <Camera ref={camera} initialViewState={{ center: [INITIAL_CENTER.longitude, INITIAL_CENTER.latitude], zoom: 13 }} />
      <GeoJSONSource id="rota" data={route}>
        <Layer type="line" id="rota-borda" paint={{ "line-color": palette.background, "line-width": 8 }} layout={{ "line-cap": "round" }} />
        <Layer type="line" id="rota-linha" paint={{ "line-color": palette.primary, "line-width": 5 }} layout={{ "line-cap": "round" }} />
      </GeoJSONSource>
      {points.map((p) => (
        <Marker key={p.id} id={p.id} lngLat={[p.longitude, p.latitude]} anchor="bottom">
          <PointPin name={p.name} />
        </Marker>
      ))}
      {me && (
        <Marker id="eu" lngLat={[me.longitude, me.latitude]} anchor="center">
          <MeDot />
        </Marker>
      )}
    </Map>
  );
}

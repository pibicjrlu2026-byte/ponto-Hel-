import { useEffect, useRef } from "react";
import { StyleSheet } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import { nextFrameKey } from "@/domain/framing";
import { useIsDark, usePalette } from "@/ui/theme";
import { MeDot, PointPin } from "./pins";
import { INITIAL_CENTER, type MapCanvasProps } from "./types";
import { DARK_GOOGLE_STYLE } from "./googleDarkStyle";

/** Google Maps (react-native-maps). Usado quando o build tem GOOGLE_MAPS_ANDROID_KEY. */
export function GoogleMap({ me, points, nearest, padding, route: path, follow = false }: MapCanvasProps) {
  const palette = usePalette();
  const dark = useIsDark();
  const map = useRef<MapView>(null);
  const framed = useRef<string | null>(null);

  useEffect(() => {
    if (!me) return;
    if (follow) {
      framed.current = null;
      map.current?.animateCamera({ center: me, zoom: 17 }, { duration: 500 });
      return;
    }
    const key = nextFrameKey(framed.current, nearest?.id ?? null);
    if (!key) return;
    framed.current = key;
    if (!nearest) {
      map.current?.animateCamera({ center: me, zoom: 15 }, { duration: 600 });
      return;
    }
    map.current?.fitToCoordinates([me, nearest], { edgePadding: padding, animated: true });
  }, [me, nearest, padding, follow]);

  const line = path?.length ? [...path] : me && nearest ? [me, nearest] : [];

  return (
    <MapView
      mapPadding={follow ? padding : undefined}
      ref={map}
      provider={PROVIDER_GOOGLE}
      style={StyleSheet.absoluteFill}
      initialRegion={{ ...INITIAL_CENTER, latitudeDelta: 0.06, longitudeDelta: 0.06 }}
      customMapStyle={dark ? DARK_GOOGLE_STYLE : []}
      toolbarEnabled={false}
      accessibilityLabel="Mapa dos pontos de acolhimento"
    >
      {line.length > 1 ? (
        <>
          <Polyline coordinates={line} strokeColor={palette.background} strokeWidth={8} lineCap="round" />
          <Polyline coordinates={line} strokeColor={palette.primary} strokeWidth={5} lineCap="round" />
        </>
      ) : null}
      {points.map((p) => (
        <Marker key={p.id} coordinate={p} anchor={{ x: 0.5, y: 1 }} tracksViewChanges={false}>
          <PointPin name={p.name} />
        </Marker>
      ))}
      {me && (
        <Marker coordinate={me} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <MeDot />
        </Marker>
      )}
    </MapView>
  );
}

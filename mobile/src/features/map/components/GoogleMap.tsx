import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import { useReduceMotion } from "@/shared/a11y/useReduceMotion";
import { useIsDark, usePalette } from "@/shared/ui/theme";
import { aroundMe, framingTargets, nextFrameKey } from "../domain/framing";
import { DARK_GOOGLE_STYLE } from "./googleDarkStyle";
import { MapLoadingCover } from "./MapLoadingCover";
import { MeDot, PointPin } from "./pins";
import { CAMERA_MS, INITIAL_CENTER, lineToDraw, ROUTE_LINE, ZOOM, type MapCanvasProps } from "./types";

const INITIAL_DELTA = 0.06;

/** Google Maps (react-native-maps). Usado quando o build tem GOOGLE_MAPS_ANDROID_KEY. */
export function GoogleMap({ me, points, nearest, padding, route, follow = false, onSelectPoint, onView, recenter = 0 }: MapCanvasProps) {
  const palette = usePalette();
  const dark = useIsDark();
  const reduceMotion = useReduceMotion();
  const map = useRef<MapView>(null);
  const framed = useRef<string | null>(null);
  const recentered = useRef(recenter);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!me) return;
    const duration = (ms: number) => (reduceMotion ? 0 : ms);
    if (follow) {
      framed.current = null;
      map.current?.animateCamera({ center: me, zoom: ZOOM.following }, { duration: duration(CAMERA_MS.follow) });
      return;
    }
    if (recentered.current !== recenter) {
      recentered.current = recenter;
      const { ne, sw } = aroundMe(me);
      map.current?.fitToCoordinates([ne, sw], { edgePadding: padding, animated: !reduceMotion });
      return;
    }
    const targets = nearest ? framingTargets(me, nearest, points) : null;
    // Reenquadra quando chegam mais pontos por perto, não só quando muda o mais próximo.
    const key = nextFrameKey(framed.current, nearest && targets ? `${nearest.id}:${targets.length}` : null);
    if (!key) return;
    framed.current = key;
    if (targets) map.current?.fitToCoordinates(targets, { edgePadding: padding, animated: !reduceMotion });
    else map.current?.animateCamera({ center: me, zoom: ZOOM.person }, { duration: duration(CAMERA_MS.frame) });
  }, [me, nearest, points, padding, follow, reduceMotion, recenter]);

  const line = lineToDraw({ me, nearest, route });

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.background }]}>
      <MapView
        mapPadding={follow ? padding : undefined}
        ref={map}
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...INITIAL_CENTER, latitudeDelta: INITIAL_DELTA, longitudeDelta: INITIAL_DELTA }}
        customMapStyle={dark ? DARK_GOOGLE_STYLE : []}
        toolbarEnabled={false}
        accessibilityLabel="Mapa dos pontos de acolhimento"
        loadingEnabled
        loadingBackgroundColor={palette.background}
        loadingIndicatorColor={palette.primary}
        onRegionChangeComplete={(r) =>
          onView?.({
            ne: { latitude: r.latitude + r.latitudeDelta / 2, longitude: r.longitude + r.longitudeDelta / 2 },
            sw: { latitude: r.latitude - r.latitudeDelta / 2, longitude: r.longitude - r.longitudeDelta / 2 },
          })
        }
        onMapLoaded={() => setLoaded(true)}
      >
        {line.length > 1 ? (
          <>
            <Polyline coordinates={line} strokeColor={palette.background} strokeWidth={ROUTE_LINE.outline} lineCap="round" />
            <Polyline coordinates={line} strokeColor={palette.primary} strokeWidth={ROUTE_LINE.line} lineCap="round" />
          </>
        ) : null}
        {points.map((p) => (
          <Marker key={p.id} coordinate={p} anchor={{ x: 0.5, y: 1 }} tracksViewChanges={false} onPress={() => onSelectPoint?.(p)}>
            <PointPin name={p.name} />
          </Marker>
        ))}
        {me && (
          <Marker coordinate={me} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <MeDot />
          </Marker>
        )}
      </MapView>
      <MapLoadingCover loaded={loaded} />
    </View>
  );
}

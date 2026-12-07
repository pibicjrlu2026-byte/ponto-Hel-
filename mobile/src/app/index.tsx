import { useEffect, useMemo, useRef } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Camera, GeoJSONSource, Layer, Map, Marker, type CameraRef } from "@maplibre/maplibre-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActionButton } from "@/components/ActionButton";
import { AlertButton } from "@/components/AlertButton";
import { EmergencyButton } from "@/components/EmergencyButton";
import { NearestPointCard } from "@/components/NearestPointCard";
import { useSafePoints } from "@/hooks/useSafePoints";
import { useUserLocation } from "@/hooks/useUserLocation";
import { findNearest } from "@/lib/geo";
import { usePalette } from "@/lib/theme";
import { useAuth } from "@/providers/AuthProvider";

// Mapa do OpenStreetMap servido pelo OpenFreeMap: gratuito, sem chave nem cartão.
const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
// Parte alta de Maceió, usada até a localização chegar.
const INITIAL_CENTER: [number, number] = [-35.7845, -9.5605];

export default function MapScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { user } = useAuth();
  const location = useUserLocation();
  const points = useSafePoints();

  const nearest = useMemo(() => {
    if (location.state.status !== "ready" || points.state.status !== "ready") return null;
    return findNearest(location.state.coords, points.state.points);
  }, [location.state, points.state]);

  // Enquadra a pessoa e o ponto mais próximo uma vez por ponto (ou só a pessoa,
  // se ainda não houver ponto), sem brigar com o arraste do mapa depois.
  const cameraRef = useRef<CameraRef>(null);
  const framed = useRef<string | null>(null);
  useEffect(() => {
    if (location.state.status !== "ready") return;
    const { latitude, longitude } = location.state.coords;
    const key = nearest ? `ponto:${nearest.item.id}` : "pessoa";
    if (framed.current === key || (framed.current && !nearest)) return;
    framed.current = key;
    if (!nearest) {
      cameraRef.current?.easeTo({ center: [longitude, latitude], zoom: 15, duration: 600 });
      return;
    }
    const { latitude: lat2, longitude: lng2 } = nearest.item;
    cameraRef.current?.fitBounds(
      [Math.min(longitude, lng2), Math.min(latitude, lat2), Math.max(longitude, lng2), Math.max(latitude, lat2)],
      { padding: { top: 110, right: 60, bottom: 340, left: 60 }, duration: 600 },
    );
  }, [location.state, nearest]);

  const me = location.state.status === "ready" ? location.state.coords : null;
  // Linha da pessoa até o ponto. A fonte fica sempre montada (vazia sem rota)
  // para não depender da ordem de carregamento do estilo do mapa.
  const route = useMemo<GeoJSON.FeatureCollection<GeoJSON.LineString>>(() => {
    if (!me || !nearest) return { type: "FeatureCollection", features: [] };
    return {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: [[me.longitude, me.latitude], [nearest.item.longitude, nearest.item.latitude]] },
        },
      ],
    };
  }, [me, nearest]);

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Map style={StyleSheet.absoluteFill} mapStyle={MAP_STYLE} logo={false} compass accessibilityLabel="Mapa dos pontos de acolhimento">
        <Camera ref={cameraRef} initialViewState={{ center: INITIAL_CENTER, zoom: 13 }} />
        <GeoJSONSource id="rota" data={route}>
          <Layer type="line" id="rota-borda" paint={{ "line-color": "#ffffff", "line-width": 8 }} layout={{ "line-cap": "round" }} />
          <Layer type="line" id="rota-linha" paint={{ "line-color": palette.primary, "line-width": 5 }} layout={{ "line-cap": "round" }} />
        </GeoJSONSource>
        {points.state.status === "ready" &&
          points.state.points.map((p) => (
            <Marker key={p.id} id={p.id} lngLat={[p.longitude, p.latitude]} anchor="bottom">
              <View accessibilityLabel={`Ponto de acolhimento: ${p.name}`} style={[styles.pin, { backgroundColor: palette.primary, borderColor: palette.background }]}>
                <Text style={[styles.pinText, { color: palette.onPrimary }]}>H</Text>
              </View>
            </Marker>
          ))}
        {me && (
          <Marker id="eu" lngLat={[me.longitude, me.latitude]} anchor="center">
            <View accessibilityLabel="Você está aqui" style={styles.me} />
          </Marker>
        )}
      </Map>

      <SafeAreaView edges={["top"]} style={styles.top} pointerEvents="box-none">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={user ? "Minha conta" : "Entrar"}
          onPress={() => router.push(user ? "/conta" : "/entrar")}
          style={[styles.chip, { backgroundColor: palette.background, borderColor: palette.border }]}
        >
          <Text style={[styles.chipText, { color: palette.text }]}>{user ? "Minha conta" : "Entrar"}</Text>
        </Pressable>
      </SafeAreaView>

      <SafeAreaView edges={["bottom"]} style={styles.panel} pointerEvents="box-none">
        <View style={[styles.sheet, { backgroundColor: palette.background }]}>
          <StatusMessage location={location} points={points} />
          {nearest ? <NearestPointCard point={nearest.item} distance={nearest.distance} /> : null}
          <AlertButton
            nearestPointId={nearest?.item.id ?? null}
            coords={location.state.status === "ready" ? location.state.coords : null}
          />
          <EmergencyButton />
        </View>
      </SafeAreaView>
    </View>
  );
}

function StatusMessage({
  location,
  points,
}: {
  location: ReturnType<typeof useUserLocation>;
  points: ReturnType<typeof useSafePoints>;
}) {
  const palette = usePalette();
  const text = (msg: string) => <Text style={[styles.message, { color: palette.text }]}>{msg}</Text>;

  if (location.state.status === "denied") {
    return (
      <View style={styles.messageBox}>
        {text("Sem acesso à localização. Libere nas configurações para ver o ponto mais próximo.")}
        <ActionButton
          label={location.state.canAskAgain ? "Tentar de novo" : "Abrir configurações"}
          background={palette.surface}
          color={palette.text}
          onPress={() => (location.state.status === "denied" && !location.state.canAskAgain ? void Linking.openSettings() : void location.retry())}
        />
      </View>
    );
  }
  if (location.state.status === "unavailable") return text(location.state.message);
  if (points.state.status === "error") {
    return (
      <View style={styles.messageBox}>
        {text("Não foi possível carregar os pontos de acolhimento.")}
        <ActionButton label="Tentar de novo" background={palette.surface} color={palette.text} onPress={() => void points.reload()} />
      </View>
    );
  }
  if (location.state.status === "loading" || points.state.status === "loading") return text("Procurando o ponto mais próximo…");
  if (points.state.points.length === 0) return text("Ainda não há pontos de acolhimento aprovados na região.");
  return null;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  panel: { position: "absolute", left: 0, right: 0, bottom: 0 },
  top: { position: "absolute", top: 0, right: 0, padding: 12 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, justifyContent: "center", margin: 12 },
  chipText: { fontSize: 16, fontWeight: "600" },
  sheet: { margin: 12, padding: 12, borderRadius: 22, gap: 12, elevation: 6 },
  messageBox: { gap: 8 },
  pin: { width: 34, height: 34, borderRadius: 17, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  pinText: { fontSize: 16, fontWeight: "800" },
  me: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#1a73e8", borderWidth: 3, borderColor: "#ffffff" },
  message: { fontSize: 16, lineHeight: 22 },
});

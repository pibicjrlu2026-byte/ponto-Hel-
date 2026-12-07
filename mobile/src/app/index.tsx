import { useEffect, useMemo, useRef } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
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

// Parte alta de Maceió, usada até a localização chegar.
const INITIAL_REGION = { latitude: -9.5605, longitude: -35.7845, latitudeDelta: 0.04, longitudeDelta: 0.04 };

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

  // Centraliza no usuário só na primeira localização, sem brigar com o arraste do mapa.
  const mapRef = useRef<MapView>(null);
  const centered = useRef(false);
  useEffect(() => {
    if (location.state.status !== "ready" || centered.current) return;
    centered.current = true;
    mapRef.current?.animateToRegion({ ...location.state.coords, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 600);
  }, [location.state]);

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <MapView
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_GOOGLE}
        ref={mapRef}
        initialRegion={INITIAL_REGION}
        showsUserLocation={location.state.status === "ready"}
        showsMyLocationButton
        accessibilityLabel="Mapa dos pontos de acolhimento"
      >
        {points.state.status === "ready" &&
          points.state.points.map((p) => (
            <Marker
              key={p.id}
              coordinate={p}
              title={p.name}
              description={p.activity ?? "Ponto de Acolhimento"}
              pinColor={palette.primary}
            />
          ))}
      </MapView>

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
  message: { fontSize: 16, lineHeight: 22 },
});

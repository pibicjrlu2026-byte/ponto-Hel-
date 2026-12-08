import { useMemo } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActionButton } from "@/ui/components/ActionButton";
import { AlertButton } from "@/ui/components/AlertButton";
import { EmergencyButton } from "@/ui/components/EmergencyButton";
import { GuidanceCard } from "@/ui/components/GuidanceCard";
import { NearestPointCard } from "@/ui/components/NearestPointCard";
import { useGuidance } from "@/ui/hooks/useGuidance";
import { useSafePoints } from "@/ui/hooks/useSafePoints";
import { useUserLocation } from "@/ui/hooks/useUserLocation";
import { findNearest } from "@/domain/geo";
import { usePalette } from "@/ui/theme";
import { MapCanvas } from "@/ui/map/MapCanvas";
import { useAuth } from "@/ui/providers/AuthProvider";

const MAP_PADDING = { top: 110, right: 60, bottom: 340, left: 60 };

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

  const me = location.state.status === "ready" ? location.state.coords : null;
  const guidance = useGuidance(me);
  const guiding = guidance.state.status !== "idle";

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <MapCanvas
        me={me}
        points={points.state.status === "ready" ? points.state.points : []}
        nearest={nearest?.item ?? null}
        padding={MAP_PADDING}
        route={guidance.state.status === "active" ? guidance.state.route.path : null}
        follow={guidance.state.status === "active" && !guidance.state.progress.arrived}
      />

      <SafeAreaView edges={["top"]} style={styles.top} pointerEvents="box-none">
        {guiding ? null : <Pressable
          accessibilityRole="button"
          accessibilityLabel={user ? "Minha conta" : "Entrar"}
          onPress={() => router.push(user ? "/conta" : "/entrar")}
          style={[styles.chip, { backgroundColor: palette.background, borderColor: palette.border }]}
        >
          <Text style={[styles.chipText, { color: palette.text }]}>{user ? "Minha conta" : "Entrar"}</Text>
        </Pressable>}
      </SafeAreaView>

      <SafeAreaView edges={["bottom"]} style={styles.panel} pointerEvents="box-none">
        <View style={[styles.sheet, { backgroundColor: palette.background }]}>
          {guidance.state.status !== "idle" ? (
            <GuidanceCard
              guidance={guidance.state}
              onStop={guidance.stop}
              onRetry={() => guidance.state.status !== "idle" && guidance.start(guidance.state.to)}
            />
          ) : (
            <>
              <StatusMessage location={location} points={points} />
              {nearest ? <NearestPointCard point={nearest.item} distance={nearest.distance} onGuide={() => guidance.start(nearest.item)} /> : null}
            </>
          )}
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

import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActiveHelpCard } from "@/features/alerts/components/ActiveHelpCard";
import { HelpButton } from "@/features/alerts/components/HelpButton";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { EmergencyButton } from "@/features/emergency/components/EmergencyButton";
import { GuidanceCard } from "@/features/guidance/components/GuidanceCard";
import { useGuidance } from "@/features/guidance/hooks/useGuidance";
import { AccountChip } from "@/features/map/components/AccountChip";
import { MapCanvas } from "@/features/map/components/MapCanvas";
import { MapSheet } from "@/features/map/components/MapSheet";
import { MapStatusMessage } from "@/features/map/components/MapStatusMessage";
import { NearestPointCard } from "@/features/map/components/NearestPointCard";
import { useNearestPoint } from "@/features/map/hooks/useNearestPoint";
import { useUserLocation } from "@/features/map/hooks/useUserLocation";
import { useSafePoints } from "@/features/points/hooks/useSafePoints";
import { usePalette } from "@/shared/ui/theme";

const MAP_EDGE = { top: 96, side: 48, aboveSheet: 24 };
const INITIAL_SHEET_HEIGHT = 300;

export default function MapScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { user, profile } = useAuth();
  const location = useUserLocation();
  const points = useSafePoints();
  const nearest = useNearestPoint(location.coords, points.state);
  const guidance = useGuidance(location.coords);
  const [sheetHeight, setSheetHeight] = useState(INITIAL_SHEET_HEIGHT);
  const active = guidance.state.status === "active" ? guidance.state : null;
  // No modo GPS o alerta vai para o ponto de destino (issue #107).
  const destination = guidance.state.status !== "idle" ? guidance.state.to : null;
  const helpPoint = destination ?? nearest?.item ?? null;

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <MapCanvas
        me={location.coords}
        points={points.state.status === "ready" ? points.state.points : []}
        nearest={nearest?.item ?? null}
        padding={{ top: MAP_EDGE.top, right: MAP_EDGE.side, bottom: sheetHeight + MAP_EDGE.aboveSheet, left: MAP_EDGE.side }}
        route={active?.route.path ?? null}
        follow={active !== null && !active.progress.arrived}
      />

      {guidance.state.status === "idle" ? (
        <SafeAreaView edges={["top"]} style={styles.top} pointerEvents="box-none">
          <AccountChip signedIn={Boolean(user)} onPress={() => router.push(user ? "/conta" : "/entrar")} />
        </SafeAreaView>
      ) : null}

      <MapSheet
        onHeightChange={setSheetHeight}
        footer={
          <>
            <HelpButton point={helpPoint ? { id: helpPoint.id, name: helpPoint.name } : null} toDestination={destination !== null} coords={location.coords} />
            <EmergencyButton />
          </>
        }
      >
        <ActiveHelpCard />
        {guidance.state.status !== "idle" ? (
          <GuidanceCard guidance={guidance.state} onStop={guidance.stop} onRetry={guidance.retry} />
        ) : (
          <>
            <MapStatusMessage location={location.state} points={points.state} onRetryLocation={() => void location.retry()} onRetryPoints={() => void points.reload()} />
            {nearest ? (
              <NearestPointCard
                point={nearest.item}
                distance={nearest.distance}
                onGuide={() => guidance.start(nearest.item)}
                onReview={
                  profile?.role === "user"
                    ? () => router.push({ pathname: "/avaliar", params: { ponto: nearest.item.id, nome: nearest.item.name } })
                    : undefined
                }
              />
            ) : null}
          </>
        )}
      </MapSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  top: { position: "absolute", top: 0, right: 0 },
});

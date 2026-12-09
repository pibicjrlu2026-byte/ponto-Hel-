import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActiveHelpCard } from "@/features/alerts/components/ActiveHelpCard";
import { HelpButton } from "@/features/alerts/components/HelpButton";
import { PendingHelpCard } from "@/features/alerts/components/PendingHelpCard";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { EmergencyButton } from "@/features/emergency/components/EmergencyButton";
import { GuidanceCard } from "@/features/guidance/components/GuidanceCard";
import { useGuidance } from "@/features/guidance/hooks/useGuidance";
import { AccountChip } from "@/features/map/components/AccountChip";
import { MapCanvas } from "@/features/map/components/MapCanvas";
import { MapSheet } from "@/features/map/components/MapSheet";
import { MapStatusMessage } from "@/features/map/components/MapStatusMessage";
import { NearestPointCard } from "@/features/map/components/NearestPointCard";
import { PointsList } from "@/features/map/components/PointsList";
import { useMapOpened } from "@/features/map/hooks/useMapOpened";
import { useNearestPoint } from "@/features/map/hooks/useNearestPoint";
import { useUserLocation } from "@/features/map/hooks/useUserLocation";
import { useKeepUnlocked } from "@/features/onboarding/hooks/useIdleLock";
import { PartnerHome } from "@/features/partner/components/PartnerHome";
import { useSafePoints } from "@/features/points/hooks/useSafePoints";
import { distanceInMeters } from "@/shared/geo/geo";
import { ActionButton } from "@/shared/ui/ActionButton";
import { usePalette } from "@/shared/ui/theme";

const MAP_EDGE = { top: 96, side: 48, aboveSheet: 24 };
const INITIAL_SHEET_HEIGHT = 300;

function MapScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { user, profile } = useAuth();
  const location = useUserLocation();
  useMapOpened();
  const points = useSafePoints();
  const nearest = useNearestPoint(location.coords, points.state);
  const readyPoints = useMemo(() => (points.state.status === "ready" ? points.state.points : []), [points.state]);
  // Ponto escolhido na lista (issue #114): vale para a rota e para o alerta no lugar do mais próximo.
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const chosen = useMemo(() => {
    const point = chosenId ? readyPoints.find((p) => p.id === chosenId) : undefined;
    return point ? { item: point, distance: location.coords ? distanceInMeters(location.coords, point) : null } : null;
  }, [chosenId, readyPoints, location.coords]);
  const shown = chosen ?? nearest;
  const guidance = useGuidance(location.coords);
  const [sheetHeight, setSheetHeight] = useState(INITIAL_SHEET_HEIGHT);
  const active = guidance.state.status === "active" ? guidance.state : null;
  // No modo GPS o alerta vai para o ponto de destino (issue #107).
  const destination = guidance.state.status !== "idle" ? guidance.state.to : null;
  const helpPoint = destination ?? shown?.item ?? null;
  // Durante a rota ela só olha o mapa: não volta para a calculadora por tempo sem uso.
  useKeepUnlocked(guidance.state.status !== "idle");
  // A confirmação do alerta diz a que distância o ponto está (issue #162).
  const helpDistance = destination ? (location.coords ? distanceInMeters(location.coords, destination) : null) : (shown?.distance ?? null);

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <MapCanvas
        me={location.coords}
        points={readyPoints}
        nearest={shown?.item ?? null}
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
            <HelpButton point={helpPoint ? { id: helpPoint.id, name: helpPoint.name, distance: helpDistance } : null} role={destination ? "destination" : chosen ? "chosen" : "nearest"} coords={location.coords} />
            <EmergencyButton />
          </>
        }
      >
        <PendingHelpCard />
        <ActiveHelpCard />
        {guidance.state.status !== "idle" ? (
          <GuidanceCard guidance={guidance.state} onStop={guidance.stop} onRetry={guidance.retry} />
        ) : (
          <>
            <MapStatusMessage location={location.state} points={points.state} onRetryLocation={() => void location.retry()} onRetryPoints={() => void points.reload()} />
            {shown ? (
              <NearestPointCard
                point={shown.item}
                distance={shown.distance}
                chosen={chosen !== null}
                onGuide={() => guidance.start(shown.item)}
                onReview={
                  profile?.role === "user"
                    ? () => router.push({ pathname: "/avaliar", params: { ponto: shown.item.id, nome: shown.item.name } })
                    : undefined
                }
              />
            ) : null}
            {chosen && nearest ? <ActionButton label="Voltar ao ponto mais próximo" onPress={() => setChosenId(null)} /> : null}
            {readyPoints.length > 0 ? (
              <ActionButton testID="points-list-open" label="Lista e filtros dos pontos" accessibilityHint="Mostra todos os pontos por distância, com filtro por tipo e por aberto agora" onPress={() => setListOpen(true)} />
            ) : null}
          </>
        )}
      </MapSheet>

      <PointsList
        visible={listOpen}
        points={readyPoints}
        me={location.coords}
        onClose={() => setListOpen(false)}
        onChoose={(point) => {
          setChosenId(point.id);
          setListOpen(false);
        }}
      />
    </View>
  );
}

/**
 * Início: o estabelecimento tem a própria tela (alertas, código, formação e equipe,
 * issue #150). Usuária e quem não entrou continuam no mapa.
 */
export default function HomeScreen() {
  const { profile } = useAuth();
  return profile?.role === "company" ? <PartnerHome /> : <MapScreen />;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  top: { position: "absolute", top: 0, right: 0 },
});

import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActiveHelpCard } from "@/features/alerts/components/ActiveHelpCard";
import { HelpButton } from "@/features/alerts/components/HelpButton";
import { PendingHelpCard } from "@/features/alerts/components/PendingHelpCard";
import { EmailVerificationGate } from "@/features/auth/components/EmailVerificationGate";
import { SignInForm } from "@/features/auth/components/SignInForm";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { EmergencyButton } from "@/features/emergency/components/EmergencyButton";
import { GuidanceCard } from "@/features/guidance/components/GuidanceCard";
import { useGuidance } from "@/features/guidance/hooks/useGuidance";
import { AccountChip, MapChip } from "@/features/map/components/AccountChip";
import { MapCanvas } from "@/features/map/components/MapCanvas";
import { MapSheet } from "@/features/map/components/MapSheet";
import { MapStatusMessage } from "@/features/map/components/MapStatusMessage";
import { NearestPointCard } from "@/features/map/components/NearestPointCard";
import { PointDetailsModal } from "@/features/map/components/PointDetailsModal";
import { PointsList } from "@/features/map/components/PointsList";
import { useMapOpened } from "@/features/map/hooks/useMapOpened";
import { useNearestPoint } from "@/features/map/hooks/useNearestPoint";
import { useUserLocation } from "@/features/map/hooks/useUserLocation";
import { homeFor } from "@/features/onboarding/domain/appMode";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { useKeepUnlocked } from "@/features/onboarding/hooks/useIdleLock";
import { PartnerHome } from "@/features/partner/components/PartnerHome";
import type { SafePoint } from "@/features/points/domain/types";
import { usePreparingShops } from "@/features/points/data/preparingShops";
import { useSafePoints } from "@/features/points/hooks/useSafePoints";
import { distanceInMeters } from "@/shared/geo/geo";
import { ActionButton } from "@/shared/ui/ActionButton";
import { TextLink } from "@/shared/ui/TextLink";
import { Body, Screen } from "@/shared/ui/Screen";
import { usePalette } from "@/shared/ui/theme";

const MAP_EDGE = { top: 96, side: 48, aboveSheet: 24 };
const INITIAL_SHEET_HEIGHT = 300;

function MapScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { user, profile } = useAuth();
  const location = useUserLocation();
  useMapOpened();
  // Pontos em volta dela; sem localização, os do território (issue #177).
  const points = useSafePoints(location.coords);
  const nearest = useNearestPoint(location.coords, points.state);
  const readyPoints = useMemo(() => (points.state.status === "ready" ? points.state.points : []), [points.state]);
  // Ponto escolhido na lista (issue #114): vale para a rota e para o alerta no lugar do mais próximo.
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const preparing = usePreparingShops(listOpen);
  // Folha de detalhes (issue #186): marcador ou "Detalhes do ponto".
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const chosen = useMemo(() => {
    const point = chosenId ? readyPoints.find((p) => p.id === chosenId) : undefined;
    return point ? { item: point, distance: location.coords ? distanceInMeters(location.coords, point) : null } : null;
  }, [chosenId, readyPoints, location.coords]);
  const shown = chosen ?? nearest;
  const details = detailsId ? (readyPoints.find((p) => p.id === detailsId) ?? null) : null;
  const choose = (point: SafePoint) => setChosenId(point.id === nearest?.item.id ? null : point.id);
  const review =
    profile?.role === "user" ? (point: SafePoint) => router.push({ pathname: "/avaliar", params: { ponto: point.id, nome: point.name } }) : undefined;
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
        onSelectPoint={guidance.state.status === "idle" ? (point) => setDetailsId(point.id) : undefined}
      />

      {guidance.state.status === "idle" ? (
        <SafeAreaView edges={["top"]} style={styles.topLeft} pointerEvents="box-none">
          {readyPoints.length > 0 ? (
            <MapChip
              testID="points-list-open"
              label="Lista"
              accessibilityLabel="Lista e filtros dos pontos"
              accessibilityHint="Mostra todos os pontos por distância, com filtro por tipo e por aberto agora"
              onPress={() => setListOpen(true)}
            />
          ) : null}
        </SafeAreaView>
      ) : null}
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
                onDetails={() => setDetailsId(shown.item.id)}
              />
            ) : null}
            {chosen && nearest ? <TextLink label="Voltar ao mais próximo" accessibilityLabel="Voltar ao ponto mais próximo" onPress={() => setChosenId(null)} /> : null}
          </>
        )}
      </MapSheet>

      <PointsList
        visible={listOpen}
        points={readyPoints}
        me={location.coords}
        preparing={preparing}
        onClose={() => setListOpen(false)}
        onChoose={(point) => {
          choose(point);
          setListOpen(false);
        }}
        onGuide={(point) => {
          setListOpen(false);
          guidance.start(point);
        }}
        onReview={
          review &&
          ((point) => {
            setListOpen(false);
            review(point);
          })
        }
      />

      <PointDetailsModal
        point={details}
        distance={details && location.coords ? distanceInMeters(location.coords, details) : null}
        onClose={() => setDetailsId(null)}
        onGuide={(point) => guidance.start(point)}
        onReview={review}
        onChoose={details && details.id !== shown?.item.id ? choose : undefined}
      />
    </View>
  );
}

function Loading() {
  const palette = usePalette();
  return (
    <View style={[styles.center, { backgroundColor: palette.background }]}>
      <ActivityIndicator color={palette.primary} accessibilityLabel="Carregando" />
    </View>
  );
}

/**
 * Início: o estabelecimento tem a própria tela (alertas, código e formação,
 * issue #150), depois de confirmar o e-mail (issue #181). No celular do
 * estabelecimento é preciso entrar antes de qualquer coisa: sem conta abre
 * direto o Entrar, nunca o mapa. A usuária continua no mapa.
 */
function AccountError() {
  const router = useRouter();
  const { reload, account } = useAuth();
  return (
    <Screen title="Não deu para abrir sua conta" edges={["top", "bottom", "left", "right"]}>
      <Body>Confira a internet e tente de novo. Se o cadastro não terminou, crie a conta de novo com o mesmo documento e a mesma senha: ele continua de onde parou.</Body>
      <ActionButton testID="account-retry" label="Tentar de novo" variant="primary" pill onPress={() => void reload()} />
      <ActionButton
        label="Criar conta de novo"
        variant="link"
        onPress={() => void account.signOut().then(() => router.push("/criar-conta"))}
      />
      <ActionButton label="Sair" variant="link" onPress={() => void account.signOut()} />
    </Screen>
  );
}

export default function HomeScreen() {
  const { user, profile, profileChecked } = useAuth();
  const { mode, resetMode } = useAppMode();
  switch (homeFor(mode, Boolean(user), profile?.role ?? null, profileChecked)) {
    case "partner":
      return (
        <EmailVerificationGate deferrable>
          <PartnerHome />
        </EmailVerificationGate>
      );
    case "signIn":
      return (
        <SignInForm
          edges={["top", "bottom", "left", "right"]}
          footer={<ActionButton testID="menu-refazer-tour" label="Não é um estabelecimento? Trocar" variant="link" onPress={() => void resetMode()} />}
        />
      );
    case "loading":
      return <Loading />;
    case "accountError":
      return <AccountError />;
    case "map":
      return <MapScreen />;
  }
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  top: { position: "absolute", top: 0, right: 0 },
  topLeft: { position: "absolute", top: 0, left: 0 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
});

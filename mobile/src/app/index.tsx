import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ActiveHelpCard, CancelHelpButton } from "@/features/alerts/components/ActiveHelpCard";
import { FinishedHelpCard } from "@/features/alerts/components/FinishedHelpCard";
import { HelpButton } from "@/features/alerts/components/HelpButton";
import { PendingHelpCard } from "@/features/alerts/components/PendingHelpCard";
import { finishedHelpStore } from "@/features/alerts/domain/activeHelp";
import { useActiveHelp } from "@/features/alerts/hooks/useActiveHelp";
import { useAccountActions } from "@/features/account/hooks/useAccountActions";
import { EmailVerificationGate } from "@/features/auth/components/EmailVerificationGate";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { EmergencyButton } from "@/features/emergency/components/EmergencyButton";
import { GuidanceCard } from "@/features/guidance/components/GuidanceCard";
import { useGuidance } from "@/features/guidance/hooks/useGuidance";
import { AccountChip, MapChip } from "@/features/map/components/AccountChip";
import { MapCanvas } from "@/features/map/components/MapCanvas";
import { RecenterButton } from "@/features/map/components/RecenterButton";
import { isAway, type Bounds } from "@/features/map/domain/framing";
import { MapSheet } from "@/features/map/components/MapSheet";
import { MapStatusMessage } from "@/features/map/components/MapStatusMessage";
import { MapTour } from "@/features/map/components/MapTour";
import { StartScreen } from "@/features/onboarding/components/StartScreen";
import { InstallHint } from "@/features/onboarding/components/InstallHint";
import { NearestPointCard } from "@/features/map/components/NearestPointCard";
import { PointDetailsModal } from "@/features/map/components/PointDetailsModal";
import { PointsList } from "@/features/map/components/PointsList";
import { useMapOpened } from "@/features/map/hooks/useMapOpened";
import { nearestOpenPoint } from "@/features/map/domain/pointFilters";
import { showToast } from "@/shared/ui/toast";
import { useNow } from "@/shared/hooks/useNow";
import { useUserLocation } from "@/features/map/hooks/useUserLocation";
import { homeFor } from "@/features/onboarding/domain/appMode";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { useKeepUnlocked } from "@/features/onboarding/hooks/useIdleLock";
import { PartnerHome } from "@/features/partner/components/PartnerHome";
import { ResearchPanel } from "@/features/research/components/ResearchPanel";
import { useTeam } from "@/features/team/hooks/useTeam";
import type { SafePoint } from "@/features/points/domain/types";
import { usePreparingShops } from "@/features/points/data/preparingShops";
import { useSafePoints } from "@/features/points/hooks/useSafePoints";
import { distanceInMeters } from "@/shared/geo/geo";
import { ActionButton } from "@/shared/ui/ActionButton";
import { TextLink } from "@/shared/ui/TextLink";
import { Body, Screen } from "@/shared/ui/Screen";
import { LoadingScreen } from "@/shared/ui/LoadingState";
import { ErrorState } from "@/shared/ui/StatePanel";
import { spacing, usePalette } from "@/shared/ui/theme";

const MAP_EDGE = { top: 96, side: 48, aboveSheet: 24 };
const INITIAL_SHEET_HEIGHT = 220;
const OPEN_CHECK_MS = 60_000;

/** `onExit`: quem olha o mapa sem conta volta para a tela inicial. */
function MapScreen({ onExit }: { onExit?: () => void } = {}) {
  const palette = usePalette();
  const router = useRouter();
  const { user, profile } = useAuth();
  const location = useUserLocation();
  useMapOpened();
  // Pontos em volta dela; sem localização, os do território (issue #177).
  const points = useSafePoints(location.coords);
  const readyPoints = useMemo(() => (points.state.status === "ready" ? points.state.points : []), [points.state]);
  // Sem ponto escolhido, o alerta e a rota vão para o aberto mais perto (horário revisto a cada minuto).
  const nowMs = useNow(OPEN_CHECK_MS);
  const nearestOpen = useMemo(() => (location.coords ? nearestOpenPoint(location.coords, readyPoints, new Date(nowMs)) : null), [location.coords, readyPoints, nowMs]);
  // Ponto escolhido na lista (issue #114): vale para a rota e para o alerta no lugar do mais próximo.
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [tipsReady, setTipsReady] = useState(false);
  const installDone = useCallback(() => setTipsReady(true), []);
  const preparing = usePreparingShops(listOpen);
  // Folha de detalhes (issue #186): marcador ou "Detalhes do ponto".
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const chosen = useMemo(() => {
    const point = chosenId ? readyPoints.find((p) => p.id === chosenId) : undefined;
    return point ? { item: point, distance: location.coords ? distanceInMeters(location.coords, point) : null } : null;
  }, [chosenId, readyPoints, location.coords]);
  // O ponto escolhido pode sair do ar (bloqueado, formação vencida): trocar de destino sem avisar confundiria.
  const pointsReady = points.state.status === "ready";
  useEffect(() => {
    if (!chosenId || !pointsReady || readyPoints.some((p) => p.id === chosenId)) return;
    setChosenId(null);
    showToast("O ponto que você escolheu não está mais disponível. Veja o mais perto de você.");
  }, [chosenId, pointsReady, readyPoints]);
  // Para onde vão a linha no mapa, o alerta e a rota: o ponto escolhido ou o aberto mais perto.
  const target = chosen ?? nearestOpen;
  const details = detailsId ? (readyPoints.find((p) => p.id === detailsId) ?? null) : null;
  const choose = (point: SafePoint) => setChosenId(point.id);
  const review =
    profile?.role === "user" ? (point: SafePoint) => router.push({ pathname: "/avaliar", params: { ponto: point.id, nome: point.name } }) : undefined;
  const guidance = useGuidance(location.coords);
  const [sheetHeight, setSheetHeight] = useState(INITIAL_SHEET_HEIGHT);
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<Bounds | null>(null);
  const [recenter, setRecenter] = useState(0);
  const covered = sheetHeight + insets.bottom + spacing.sm;
  const away = location.coords !== null && view !== null && isAway(location.coords, view, screen, { top: 0, bottom: covered });
  const active = guidance.state.status === "active" ? guidance.state : null;
  // No modo GPS o alerta vai para o ponto de destino (issue #107).
  const destination = guidance.state.status !== "idle" ? guidance.state.to : null;
  const helpPoint = destination ?? target?.item ?? null;
  // Durante a rota ela só olha o mapa: não volta para a calculadora por tempo sem uso.
  useKeepUnlocked(guidance.state.status !== "idle");
  // A confirmação do alerta diz a que distância o ponto está (issue #162).
  const helpDistance = destination ? (location.coords ? distanceInMeters(location.coords, destination) : null) : (target?.distance ?? null);

  const { help } = useActiveHelp();
  const finished = useSyncExternalStore(finishedHelpStore.subscribe, finishedHelpStore.get) !== null;
  // No ponto avisado quem encerra é "Estou em segurança", no cartão da chegada.
  const arrivedAtHelp = Boolean(help && active?.progress.arrived && help.pointId === active.to.id);
  // App reaberto ou rota encerrada com o alerta ativo: o caminho até o ponto avisado continua a um toque.
  const helpTarget = help?.pointId && guidance.state.status === "idle" && chosen?.item.id !== help.pointId ? (readyPoints.find((p) => p.id === help.pointId) ?? null) : null;
  const helpButton = (
    <HelpButton
      point={helpPoint ? { id: helpPoint.id, name: helpPoint.name, distance: helpDistance } : null}
      role={destination ? "destination" : chosen ? "chosen" : "nearest"}
      coords={location.coords}
      onSent={destination || !target ? undefined : () => guidance.start(target.item)}
      again={help !== null || finished}
    />
  );

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <MapCanvas
        me={location.coords}
        points={readyPoints}
        nearest={target?.item ?? null}
        padding={{ top: MAP_EDGE.top, right: MAP_EDGE.side, bottom: sheetHeight + MAP_EDGE.aboveSheet, left: MAP_EDGE.side }}
        route={active?.route.path ?? null}
        follow={active !== null && !active.progress.arrived}
        onSelectPoint={guidance.state.status === "idle" ? (point) => setDetailsId(point.id) : undefined}
        onView={setView}
        recenter={recenter}
      />
      {away ? <RecenterButton bottom={covered + spacing.md} onPress={() => setRecenter((n) => n + 1)} /> : null}

      {guidance.state.status === "idle" ? (
        <SafeAreaView edges={["top"]} style={styles.topLeft} pointerEvents="box-none">
          {chosen ? <MapChip testID="map-back" label="‹ Voltar" accessibilityLabel="Voltar" accessibilityHint="Desmarca o ponto e volta para o alerta de ajuda" onPress={() => setChosenId(null)} /> : onExit ? <MapChip testID="map-exit" label="‹ Início" accessibilityLabel="Voltar ao início" onPress={onExit} /> : null}
        </SafeAreaView>
      ) : null}
      {/* Também durante a rota: a conta abre por cima e o trajeto continua. */}
      <SafeAreaView edges={["top"]} style={styles.top} pointerEvents="box-none">
        <AccountChip signedIn={Boolean(user)} onPress={() => router.push(user ? "/conta" : "/entrar")} />
      </SafeAreaView>

      <MapSheet
        active={help !== null || finished}
        onHeightChange={setSheetHeight}
        footer={
          <>
            {help ? (
              <View style={styles.actions}>
                {arrivedAtHelp ? null : <View style={styles.cancel}><CancelHelpButton /></View>}
                <View style={styles.action}><EmergencyButton short={!arrivedAtHelp} /></View>
              </View>
            ) : finished ? (
              <View style={styles.actions}>
                <View style={styles.cancel}>{helpButton}</View>
                <View style={styles.action}><EmergencyButton short /></View>
              </View>
            ) : (
              <>
                {helpButton}
                <EmergencyButton />
              </>
            )}
            {guidance.state.status === "idle" && !finished && readyPoints.length > 0 ? (
              <TextLink
                testID="points-list-open"
                label="Ver pontos"
                align="center"
                accessibilityLabel="Lista e filtros dos pontos"
                accessibilityHint="Mostra todos os pontos por distância, com filtro por tipo e por aberto agora"
                onPress={() => setListOpen(true)}
              />
            ) : null}
          </>
        }
      >
        <PendingHelpCard />
        <ActiveHelpCard />
        {helpTarget ? <ActionButton testID="como-chegar-alerta" label="Como chegar" variant="primary" onPress={() => guidance.start(helpTarget)} /> : null}
        <FinishedHelpCard onDone={guidance.stop} />
        {finished ? null : guidance.state.status !== "idle" ? (
          <GuidanceCard guidance={guidance.state} onStop={guidance.stop} onRetry={guidance.retry} />
        ) : (
          <>
            <MapStatusMessage location={location.state} points={points.state} onRetryLocation={() => void location.retry()} onRetryPoints={() => void points.reload()} />
            {chosen ? (
              <NearestPointCard
                point={chosen.item}
                distance={chosen.distance}
                chosen
                onGuide={() => guidance.start(chosen.item)}
                onDetails={() => setDetailsId(chosen.item.id)}
              />
            ) : null}
          </>
        )}
        {help && !arrivedAtHelp ? helpButton : null}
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

      {/* Primeiro: pôr o app na tela inicial (só no navegador do celular); depois, o tour do mapa. */}
      <InstallHint onDone={installDone} />
      {tipsReady ? <MapTour /> : null}

      <PointDetailsModal
        point={details}
        distance={details && location.coords ? distanceInMeters(location.coords, details) : null}
        onClose={() => setDetailsId(null)}
        onGuide={(point) => guidance.start(point)}
        onReview={review}
        onChoose={details && details.id !== chosen?.item.id ? choose : undefined}
      />
    </View>
  );
}

function Loading() {
  const { reload } = useAuth();
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), 12_000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <LoadingScreen
      message={timedOut ? "A sessão está demorando mais que o esperado." : "Preparando o Ponto Helô…"}
      detail={timedOut ? "Verifique sua conexão e tente novamente." : "Estamos recuperando sua sessão com segurança."}
      action={timedOut ? <ActionButton label="Tentar novamente" variant="primary" pill onPress={() => { setTimedOut(false); void reload(); }} /> : null}
    />
  );
}

/**
 * Início: o estabelecimento tem a própria tela (alertas, código e formação,
 * issue #150), depois de confirmar o e-mail (issue #181). Sem conta, abre a
 * tela inicial. A usuária continua no mapa.
 */
function AccountError() {
  const router = useRouter();
  const { reload, account } = useAuth();
  const { logout } = useAccountActions();
  return (
    <Screen title="Não deu para abrir sua conta" edges={["top", "bottom", "left", "right"]}>
      <ErrorState testID="account-error" title="Sua conta não carregou" message="Pode ser a internet." onRetry={() => void reload()} />
      <EmergencyButton />
      <Body muted>Se o cadastro não terminou, crie a conta de novo com o mesmo documento e a mesma senha: ele continua de onde parou.</Body>
      <ActionButton
        label="Criar conta de novo"
        variant="link"
        onPress={() => void account.signOut().then(() => router.push("/criar-conta"))}
      />
      <ActionButton label="Sair" variant="link" onPress={() => void logout.trigger()} />
    </Screen>
  );
}

export default function HomeScreen() {
  const { logout } = useAccountActions();
  const { user, profile, profileChecked, admin } = useAuth();
  const { mode } = useAppMode();
  const [guest, setGuest] = useState(false);
  const { team, known: accessChecked } = useTeam();
  switch (homeFor(mode, Boolean(user), profile?.role ?? null, profileChecked, team, accessChecked)) {
    case "team":
      return <ResearchPanel home admin={admin} />;
    case "partner":
      return (
        <EmailVerificationGate deferrable onSignOut={() => void logout.trigger()}>
          <PartnerHome />
        </EmailVerificationGate>
      );
    case "start":
      return guest ? <MapScreen onExit={() => setGuest(false)} /> : <StartScreen onSeeMap={() => setGuest(true)} />;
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
  actions: { flexDirection: "row", gap: spacing.sm },
  action: { flex: 1 },
  cancel: { flex: 1.5 },
  topLeft: { position: "absolute", top: 0, left: 0 },
});

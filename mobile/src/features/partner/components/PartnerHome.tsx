import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect } from "react";
import { IncomingAlertCard } from "@/features/alerts/components/IncomingAlertCard";
import { useIncomingAlerts } from "@/features/alerts/hooks/useIncomingAlerts";
import { HowToHelpLink } from "@/features/guide/components/HowToHelpLink";
import { AccountChip } from "@/features/map/components/AccountChip";
import { SafetyCodeCard } from "@/features/safetyCode/components/SafetyCodeCard";
import { TrainingStatusCard } from "@/features/training/components/TrainingStatusCard";
import { useTrainingStatus } from "@/features/training/hooks/useTrainingStatus";
import { needsEmailVerification } from "@/features/auth/domain/emailVerification";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { fontSize, spacing, usePalette } from "@/shared/ui/theme";
import { decisionNote, STATUS_TEXT, type MyPoint } from "../domain/pointForm";
import { useMyPoint } from "../hooks/useMyPoint";
import { helpMetrics, shouldOpenTraining, waitingAlerts } from "../domain/helpMetrics";
import { TextLink } from "@/shared/ui/TextLink";
import { InstallHint } from "@/features/onboarding/components/InstallHint";

function Header({ title }: { title: string }) {
  const palette = usePalette();
  const router = useRouter();
  return (
    <View style={styles.header}>
      <Text accessibilityRole="header" numberOfLines={2} style={[styles.title, { color: palette.text }]}>
        {title}
      </Text>
      <AccountChip signedIn onPress={() => router.push("/conta")} />
    </View>
  );
}

/** Abriu a formação automaticamente nesta abertura do app (primeiro acesso). */
let trainingOpened = false;

/** Primeiro acesso: a formação ainda não começou, então o início leva direto para ela. */
function useOpenTrainingFirst(state: ReturnType<typeof useTrainingStatus>["trainingState"]) {
  const router = useRouter();
  useEffect(() => {
    if (!shouldOpenTraining(state, trainingOpened)) return;
    trainingOpened = true;
    router.push("/formacao");
  }, [state, router]);
}

/** Ainda sem cadastro: formação (pode ser feita antes) e os dados do ponto. */
function NoPoint() {
  const router = useRouter();
  const { profile, profileLoading } = useAuth();
  const training = useTrainingStatus();
  useOpenTrainingFirst(training.trainingState);
  const confirmFirst = needsEmailVerification(profile, profileLoading);
  return (
    <>
      <Card highlighted>
        <Body>Cadastre o seu estabelecimento. A equipe do projeto confere antes de mostrar no mapa.</Body>
        {confirmFirst ? <Body muted>Para enviar o cadastro, falta confirmar o e-mail do estabelecimento. Toque em Cadastrar o ponto para receber o código.</Body> : null}
        <ActionButton testID="home-cadastrar" label="Cadastrar o ponto" variant="primary" onPress={() => router.push("/estabelecimento")} />
      </Card>
      <SectionTitle>Formação</SectionTitle>
      <TrainingStatusCard {...training} />
      <HowToHelpLink />
      <InstallHint />
    </>
  );
}


function Metric({ value, label }: { value: number; label: string }) {
  const palette = usePalette();
  return (
    <View style={styles.metric} accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={[styles.metricValue, { color: palette.text }]}>{value}</Text>
      <Text style={[styles.metricLabel, { color: palette.muted }]}>{label}</Text>
    </View>
  );
}

function PointHome({ uid, point }: { uid: string; point: MyPoint }) {
  const router = useRouter();
  const palette = usePalette();
  const training = useTrainingStatus();
  const { alerts, error, repo } = useIncomingAlerts();
  const waiting = waitingAlerts(alerts);
  const metrics = helpMetrics(alerts, Date.now());
  const note = decisionNote(point);
  useOpenTrainingFirst(training.trainingState);

  return (
    <>
      {point.status !== "liberado" ? <Body muted>{STATUS_TEXT[point.status]}</Body> : null}
      {note ? <Body muted>{note}</Body> : null}

      <SectionTitle>Alertas não atendidos</SectionTitle>
      <ErrorText>{error}</ErrorText>
      {waiting.length === 0 && !error ? <Body muted>Nenhum alerta aguardando.</Body> : null}
      {waiting.map((a) => (
        <IncomingAlertCard key={a.id} alert={a} repo={repo} />
      ))}
      <TextLink testID="home-historico" label="Histórico de alertas" onPress={() => router.push("/alertas")} />

      {point.status === "liberado" ? <SafetyCodeCard pointId={uid} audience="ponto" /> : null}

      <SectionTitle>Auxílios</SectionTitle>
      <View testID="home-metricas" style={[styles.metrics, { borderColor: palette.border }]}>
        <Metric value={metrics.helped} label="atendidas" />
        <Metric value={metrics.waiting} label="aguardando" />
        <Metric value={metrics.recent} label="em 30 dias" />
      </View>

      <SectionTitle>Formação</SectionTitle>
      <TrainingStatusCard {...training} />
      <HowToHelpLink />
      <InstallHint />
    </>
  );
}

/**
 * Início do estabelecimento (issue #150): sem mapa nem disfarce. Primeiro os
 * alertas que ainda pedem ação, depois o código de segurança, as métricas de
 * auxílio e a formação. Dados do ponto e histórico ficam em Minha conta.
 */
export function PartnerHome() {
  const palette = usePalette();
  const { uid, state, retry } = useMyPoint();
  const point = state.status === "ready" ? state.point : null;
  return (
    <SafeAreaView testID="partner-home" edges={["top", "bottom", "left", "right"]} style={[styles.safe, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Header title={point?.name || "Meu ponto"} />
        {state.status === "loading" || !uid ? (
          <Body muted>Carregando…</Body>
        ) : state.status === "error" ? (
          <>
            <ErrorText>{state.message}</ErrorText>
            <ActionButton testID="home-retry" label="Tentar de novo" onPress={retry} />
          </>
        ) : point ? (
          <PointHome uid={uid} point={point} />
        ) : (
          <NoPoint />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md, paddingBottom: spacing.lg * 2 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  title: { flex: 1, fontSize: fontSize.title, fontWeight: "800", letterSpacing: -0.3 },
  metrics: { flexDirection: "row", borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, paddingVertical: spacing.md },
  metric: { flex: 1, alignItems: "center", gap: 2 },
  metricValue: { fontSize: 28, fontWeight: "700" },
  metricLabel: { fontSize: 14 },
});

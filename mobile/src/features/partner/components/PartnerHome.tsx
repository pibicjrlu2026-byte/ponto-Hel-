import { useRouter } from "expo-router";
import { HandHeart, MessageCircleWarning, ShieldCheck, Star, type LucideIcon } from "lucide-react-native";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect, useState } from "react";
import { AccountMenu } from "@/features/account/components/AccountMenu";
import { TrainingFlow } from "@/features/training/components/TrainingFlow";
import { IncomingAlertCard } from "@/features/alerts/components/IncomingAlertCard";
import { useIncomingAlerts } from "@/features/alerts/hooks/useIncomingAlerts";
import { HowToHelpLink } from "@/features/guide/components/HowToHelpLink";
import { SafetyCodeCard } from "@/features/safetyCode/components/SafetyCodeCard";
import { useTrainingStatus } from "@/features/training/hooks/useTrainingStatus";
import { needsEmailVerification } from "@/features/auth/domain/emailVerification";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { depth, fontSize, radius, spacing, usePalette } from "@/shared/ui/theme";
import { decisionNote, DRAFT_STATUS_TEXT, STATUS_TEXT, type MyPoint } from "../domain/pointForm";
import { useMyPoint } from "../hooks/useMyPoint";
import { helpMetrics, shouldOpenTraining, waitingAlerts } from "../domain/helpMetrics";
import { TextLink } from "@/shared/ui/TextLink";
import { InstallHint } from "@/features/onboarding/components/InstallHint";
import type { PartnerTab } from "../domain/partnerTabs";
import { useReviewSummary } from "../hooks/useReviewSummary";
import { PartnerRequests } from "./PartnerRequests";
import { PartnerTabBar } from "./PartnerTabBar";

type Go = (tab: PartnerTab) => void;

const BADGE: Record<MyPoint["status"], string> = { draft: "Cadastro não enviado", liberado: "Ponto de Acolhimento ativo", pending: "Cadastro em análise", bloqueado: "Ponto bloqueado" };
const formatCnpj = (d: string) => d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");

/** Cartão vinho do alto: situação do ponto, nome e CNPJ. */
function Hero({ point }: { point: MyPoint | null }) {
  const p = usePalette();
  const name = point?.name || "Meu ponto de acolhimento";
  return (
    <View testID="partner-hero" style={[styles.hero, depth, { backgroundColor: p.primary }]}>
      <View style={[styles.badge, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
        <ShieldCheck color={p.onPrimary} size={16} />
        <Text style={[styles.badgeText, { color: p.onPrimary }]}>{point ? BADGE[point.status] : "Cadastro não enviado"}</Text>
      </View>
      <Text style={[styles.heroEyebrow, { color: p.onPrimary }]}>MEU PONTO DE ACOLHIMENTO</Text>
      <Text accessibilityRole="header" numberOfLines={2} style={[styles.heroTitle, { color: p.onPrimary }]}>{name}</Text>
      {point?.cnpj ? (
        <View style={[styles.documentPill, { backgroundColor: "rgba(255,255,255,0.14)" }]}>
          <Text style={[styles.documentLabel, { color: p.onPrimary }]}>CNPJ</Text>
          <Text style={[styles.heroSub, { color: p.onPrimary }]}>{formatCnpj(point.cnpj)}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Abriu a formação automaticamente nesta abertura do app (primeiro acesso). */
let trainingOpened = false;

/** Primeiro acesso: a formação ainda não começou, então o início leva direto para ela. */
function useOpenTrainingFirst(state: ReturnType<typeof useTrainingStatus>["trainingState"], go: Go) {
  useEffect(() => {
    if (!shouldOpenTraining(state, trainingOpened)) return;
    trainingOpened = true;
    go("formacao");
  }, [state, go]);
}

/** Ainda sem cadastro: formação (pode ser feita antes) e os dados do ponto. */
function NoPoint({ go }: { go: Go }) {
  const router = useRouter();
  const { profile, profileLoading } = useAuth();
  const training = useTrainingStatus();
  useOpenTrainingFirst(training.trainingState, go);
  const confirmFirst = needsEmailVerification(profile, profileLoading);
  return (
    <>
      <Card highlighted>
        <Body>Cadastre o seu ponto de acolhimento. A administração confere antes de mostrar no mapa.</Body>
        {confirmFirst ? <Body muted>Para enviar o cadastro, falta confirmar o e-mail do ponto. Toque em Cadastrar o ponto para receber o código.</Body> : null}
        <ActionButton testID="home-cadastrar" label="Cadastrar o ponto" variant="primary" onPress={() => router.push("/estabelecimento")} />
      </Card>
      <HowToHelpLink />
      <InstallHint />
    </>
  );
}


type Tone = "info" | "teal" | "warning";

function Metric({ icon: Icon, value, label, tone }: { icon: LucideIcon; value: string; label: string; tone: Tone }) {
  const p = usePalette();
  return (
    <View style={[styles.metric, depth, { backgroundColor: p.elevated }]} accessible accessibilityLabel={`${value} ${label}`}>
      <View style={[styles.metricIcon, { backgroundColor: p[`${tone}Surface`] }]}>
        <Icon color={p[tone]} size={20} />
      </View>
      <Text style={[styles.metricValue, { color: p.text }]}>{value}</Text>
      <Text style={[styles.metricLabel, { color: p.muted }]}>{label}</Text>
    </View>
  );
}

function PointHome({ uid, point, go }: { uid: string; point: MyPoint; go: Go }) {
  const training = useTrainingStatus();
  const { alerts, error, repo } = useIncomingAlerts();
  const reviews = useReviewSummary(uid);
  const waiting = waitingAlerts(alerts);
  const metrics = helpMetrics(alerts, Date.now());
  const note = decisionNote(point);
  useOpenTrainingFirst(training.trainingState, go);
  const rating = reviews?.average != null ? reviews.average.toFixed(1).replace(".", ",") : "—";

  return (
    <>
      {point.status !== "liberado" ? <Body muted>{point.status === "draft" ? DRAFT_STATUS_TEXT : STATUS_TEXT[point.status]}</Body> : null}
      {note ? <Body muted>{note}</Body> : null}

      <View testID="home-metricas" style={styles.metrics}>
        <Metric icon={MessageCircleWarning} value={String(metrics.total)} label="Solicitações" tone="info" />
        <Metric icon={HandHeart} value={String(metrics.helped)} label="Acolhimentos" tone="teal" />
        <Metric icon={Star} value={reviews && reviews.count > 0 ? rating : String(reviews?.count ?? "—")} label="Avaliações" tone="warning" />
      </View>

      <SectionTitle>Solicitações ativas</SectionTitle>
      <ErrorText>{error}</ErrorText>
      {waiting.length === 0 && !error ? (
        <Card raised>
          <Body muted>Nenhum pedido aguardando. Quando chegar, aparece aqui e o celular avisa.</Body>
        </Card>
      ) : null}
      {waiting.map((a) => (
        <IncomingAlertCard key={a.id} alert={a} repo={repo} />
      ))}
      <TextLink testID="home-historico" label="Ver todas as solicitações" onPress={() => go("solicitacoes")} />

      {point.status === "liberado" ? <SafetyCodeCard pointId={uid} audience="ponto" /> : null}

      <SectionTitle>Guia rápido</SectionTitle>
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
  const [tab, setTab] = useState<PartnerTab>("inicio");
  const { alerts } = useIncomingAlerts();
  const waiting = waitingAlerts(alerts).length;
  return (
    <View testID="partner-home" style={styles.safe}>
      <View style={styles.safe}>
        {tab === "inicio" ? <Inicio go={setTab} /> : tab === "solicitacoes" ? <PartnerRequests /> : tab === "formacao" ? <TrainingFlow /> : <AccountMenu embedded />}
      </View>
      <PartnerTabBar tab={tab} onChange={setTab} waiting={waiting} />
    </View>
  );
}

function Inicio({ go }: { go: Go }) {
  const palette = usePalette();
  const { uid, state, retry } = useMyPoint();
  const point = state.status === "ready" ? state.point : null;
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={[styles.safe, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Hero point={point} />
        {state.status === "loading" || !uid ? (
          <SkeletonList />
        ) : state.status === "error" ? (
          <>
            <ErrorText>{state.message}</ErrorText>
            <ActionButton testID="home-retry" label="Tentar de novo" onPress={retry} />
          </>
        ) : point && point.status !== "draft" ? (
          <PointHome uid={uid} point={point} go={go} />
        ) : (
          <NoPoint go={go} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md, paddingBottom: spacing.lg * 2 },
  hero: { borderRadius: radius.card, padding: spacing.lg, gap: spacing.sm },
  badge: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  badgeText: { fontSize: 13, fontWeight: "700" },
  heroEyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 1.1, opacity: 0.8 },
  heroTitle: { fontSize: fontSize.title, fontWeight: "800", letterSpacing: -0.3 },
  documentPill: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xs, alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  documentLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.7 },
  heroSub: { fontSize: fontSize.small, fontWeight: "600", opacity: 0.95 },
  metrics: { flexDirection: "row", gap: spacing.sm },
  metric: { flex: 1, alignItems: "center", gap: 4, borderRadius: radius.lg, paddingVertical: spacing.md, paddingHorizontal: 4 },
  metricIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  metricValue: { fontSize: 24, fontWeight: "800" },
  metricLabel: { fontSize: 12, fontWeight: "600" },
});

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
import { useLoginDocument } from "@/features/account/hooks/useLoginDocument";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ErrorState } from "@/shared/ui/StatePanel";
import { useNow } from "@/shared/hooks/useNow";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { fontSize, radius, spacing, useDepth, usePalette } from "@/shared/ui/theme";
import { decisionNote, EDIT_PENDING_TEXT, missingData, pointSituation, type MyPoint } from "../domain/pointForm";
import { useMyPoint } from "../hooks/useMyPoint";
import { helpMetrics, shouldOpenTraining, waitingAlerts } from "../domain/helpMetrics";
import { TextLink } from "@/shared/ui/TextLink";
import { AfterAccountTour } from "@/features/onboarding/components/AfterAccountTour";
import { InstallHint } from "@/features/onboarding/components/InstallHint";
import type { PartnerTab } from "../domain/partnerTabs";
import { useReviewSummary } from "../hooks/useReviewSummary";
import { useFirstAccess } from "../data/firstAccess";
import { FirstAccessCards } from "./FirstAccessCards";
import { PartnerRequests } from "./PartnerRequests";
import { PartnerTabBar } from "./PartnerTabBar";

const located = (p: MyPoint | null) => !p || typeof p.lat === "number";

type Go = (tab: PartnerTab) => void;

/** De quanto em quanto tempo um pedido antigo deixa de contar como ativo. */
const CLOCK_MS = 60_000;

/** Cartão vinho do alto: situação do ponto, nome e documento do login. `loaded`: sem isso, carregar ou falhar pareceria uma situação do ponto. */
function Hero({ point, loaded, training }: { point: MyPoint | null; loaded: boolean; training: string | null }) {
  const { profile } = useAuth();
  const p = usePalette();
  const depth = useDepth();
  const document = useLoginDocument();
  const name = point?.name || profile?.name || "Meu ponto de acolhimento";
  return (
    <View testID="partner-hero" style={[styles.hero, depth, { backgroundColor: p.hero }]}>
      {loaded ? (
        <View style={[styles.badge, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
          <ShieldCheck color={p.onHero} size={16} />
          <Text style={[styles.badgeText, { color: p.onHero }]}>{pointSituation(point?.status ?? null, training, located(point)).badge}</Text>
        </View>
      ) : null}
      <Text style={[styles.heroEyebrow, { color: p.onHero }]}>MEU PONTO DE ACOLHIMENTO</Text>
      <Text accessibilityRole="header" numberOfLines={2} style={[styles.heroTitle, { color: p.onHero }]}>{name}</Text>
      {document.value ? (
        <View style={[styles.documentPill, { backgroundColor: "rgba(255,255,255,0.14)" }]}>
          <Text style={[styles.documentLabel, { color: p.onHero }]}>{document.label}</Text>
          <Text style={[styles.heroSub, { color: p.onHero }]}>{document.value}</Text>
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

type Training = ReturnType<typeof useTrainingStatus>;

/** Falta fazer (ou refazer) a formação: sem ela o ponto não aparece no mapa. */
function TrainingCard({ training, go }: { training: Training; go: Go }) {
  const p = usePalette();
  const { card } = training;
  if (!card?.first) return null;
  return (
    <Card highlighted>
      <Text style={[styles.cardTitle, { color: p.text }]}>{card.title}</Text>
      <ActionButton testID="home-formacao" label={card.action} variant="primary" onPress={() => go("formacao")} />
    </Card>
  );
}

type Tone = "info" | "teal" | "warning";

function Metric({ icon: Icon, value, label, tone }: { icon: LucideIcon; value: string; label: string; tone: Tone }) {
  const p = usePalette();
  const depth = useDepth();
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

function PointHome({ uid, point, go, training }: { uid: string; point: MyPoint; go: Go; training: Training }) {
  const missing = missingData(point);
  const router = useRouter();
  const { alerts, loading, error, repo } = useIncomingAlerts();
  const reviews = useReviewSummary(uid);
  const now = useNow(CLOCK_MS);
  const waiting = waitingAlerts(alerts, now);
  const metrics = helpMetrics(alerts, now);
  const situation = pointSituation(point.status, training.trainingState, located(point));
  const note = decisionNote(point);
  const rating = reviews?.average != null ? reviews.average.toFixed(1).replace(".", ",") : "—";

  return (
    <>
      {situation.text ? <Body muted>{situation.text}</Body> : null}
      {point.status === "liberado" && point.pendingEdit ? <Body>{EDIT_PENDING_TEXT}</Body> : null}
      {note ? <Body>{note}</Body> : null}
      {point.status === "bloqueado" ? <ActionButton testID="home-corrigir" label="Corrigir dados do ponto" variant="primary" onPress={() => router.push("/estabelecimento")} /> : null}
      {missing.length && point.status !== "bloqueado" ? (
        <Card raised>
          <Body>{`Falta informar: ${missing.join(", ")}.`}</Body>
          <ActionButton testID="home-completar" label="Completar dados do ponto" onPress={() => router.push("/estabelecimento")} />
        </Card>
      ) : null}
      <TrainingCard training={training} go={go} />

      <View testID="home-metricas" style={styles.metrics}>
        <Metric icon={MessageCircleWarning} value={loading ? "—" : String(metrics.total)} label="Solicitações" tone="info" />
        <Metric icon={HandHeart} value={loading ? "—" : String(metrics.helped)} label="Acolhimentos" tone="teal" />
        <Metric icon={Star} value={reviews && reviews.count > 0 ? rating : String(reviews?.count ?? "—")} label="Avaliações" tone="warning" />
      </View>

      <SectionTitle>Solicitações ativas</SectionTitle>
      <ErrorText>{error}</ErrorText>
      {loading ? <SkeletonList rows={1} /> : null}
      {waiting.length === 0 && !loading && !error ? (
        <Card raised>
          <Body muted>{situation.live ? "Nenhum pedido aguardando. Quando chegar, aparece aqui e o celular avisa." : "Nenhum pedido. O ponto começa a receber quando aparecer no mapa."}</Body>
        </Card>
      ) : null}
      {waiting.map((a) => (
        <IncomingAlertCard key={a.id} alert={a} repo={repo} />
      ))}
      <TextLink testID="home-historico" label="Ver todas as solicitações" onPress={() => go("solicitacoes")} />

      {situation.live ? <SafetyCodeCard pointId={uid} /> : null}

      <SectionTitle>Guia rápido</SectionTitle>
      <HowToHelpLink />

      <AfterAccountTour>
        <InstallHint />
      </AfterAccountTour>
    </>
  );
}

/** Perfil com o mesmo nome do início e dos dados do ponto. */
function Profile() {
  const { state } = useMyPoint();
  return <AccountMenu embedded name={state.status === "ready" ? state.point?.name : undefined} />;
}

/**
 * Início do estabelecimento (issue #150): sem mapa nem disfarce. Primeiro os
 * alertas que ainda pedem ação, depois o código de segurança, as métricas de
 * auxílio e a formação. Dados do ponto e histórico ficam em Minha conta.
 */
export function PartnerHome() {
  const [tab, setTab] = useState<PartnerTab>("inicio");
  const { alerts } = useIncomingAlerts();
  const waiting = waitingAlerts(alerts, useNow(CLOCK_MS)).length;
  return (
    <View testID="partner-home" style={styles.safe}>
      <View style={styles.safe}>
        {tab === "inicio" ? <Inicio go={setTab} /> : tab === "solicitacoes" ? <PartnerRequests /> : tab === "formacao" ? <TrainingFlow onExit={() => setTab("inicio")} /> : <Profile />}
      </View>
      <PartnerTabBar tab={tab} onChange={setTab} waiting={waiting} />
    </View>
  );
}

/** Conta recém-criada cujo cadastro ainda está chegando: já conta como em análise. */
const NEW_POINT: MyPoint = { status: "pending", cnpj: null };

function Inicio({ go }: { go: Go }) {
  const palette = usePalette();
  const { uid, state, retry } = useMyPoint();
  const point = state.status === "ready" ? state.point : null;
  const training = useTrainingStatus();
  const access = useFirstAccess(uid, () => {
    if (!point || point.status === "draft") retry();
  });
  // Os termos e a troca da senha vêm antes da formação.
  const settled = access !== null && !access.needsConsent && !access.temporaryPassword;
  useOpenTrainingFirst(settled ? training.trainingState : null, go);
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={[styles.safe, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Hero point={point} loaded={state.status === "ready"} training={training.trainingState} />
        <FirstAccessCards access={access} />
        {state.status === "loading" || !uid ? (
          <SkeletonList />
        ) : state.status === "error" ? (
          <ErrorState testID="home" title={state.message} onRetry={retry} />
        ) : (
          <PointHome uid={uid} point={point ?? NEW_POINT} go={go} training={training} />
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
  cardTitle: { fontSize: fontSize.body, fontWeight: "700" },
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

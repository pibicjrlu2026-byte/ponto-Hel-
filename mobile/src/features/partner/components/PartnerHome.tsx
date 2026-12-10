import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { IncomingAlertsList } from "@/features/alerts/components/IncomingAlertsList";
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

/** Ainda sem cadastro: o primeiro passo é preencher os dados do ponto. */
function NoPoint() {
  const router = useRouter();
  const { profile, profileLoading } = useAuth();
  const confirmFirst = needsEmailVerification(profile, profileLoading);
  return (
    <Card highlighted>
      <Body>Cadastre o seu estabelecimento. A equipe do projeto confere antes de mostrar no mapa.</Body>
      {confirmFirst ? <Body muted>Para enviar o cadastro, falta confirmar o e-mail do estabelecimento. Toque em Cadastrar o ponto para receber o código.</Body> : null}
      <ActionButton testID="home-cadastrar" label="Cadastrar o ponto" variant="primary" onPress={() => router.push("/estabelecimento")} />
    </Card>
  );
}

function PointHome({ uid, point }: { uid: string; point: MyPoint }) {
  const router = useRouter();
  const training = useTrainingStatus();
  // Sem formação (ou com versão nova pendente) o convite vem antes de tudo.
  const trainingFirst = training.card?.first ?? false;
  const note = decisionNote(point);
  return (
    <>
      {point.status !== "liberado" ? <Body>{STATUS_TEXT[point.status]}</Body> : null}
      {note ? <Body>{note}</Body> : null}
      {trainingFirst ? <TrainingStatusCard {...training} /> : null}

      <SectionTitle>Alertas</SectionTitle>
      <IncomingAlertsList />

      {point.status === "liberado" ? <SafetyCodeCard pointId={uid} audience="ponto" /> : null}
      <HowToHelpLink />

      {!trainingFirst ? (
        <>
          <SectionTitle>Formação</SectionTitle>
          <TrainingStatusCard {...training} />
        </>
      ) : null}

      <SectionTitle>Cadastro</SectionTitle>
      <ActionButton testID="home-dados" label="Dados do ponto" onPress={() => router.push("/estabelecimento")} />
    </>
  );
}

/**
 * Início do estabelecimento (issue #150): alertas ao vivo, código de segurança,
 * formação a um toque e equipe na primeira tela. Os dados cadastrais ficam em
 * "Dados do ponto".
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
});
